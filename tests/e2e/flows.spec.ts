import { expect, test } from "@playwright/test";
import {
  alreadyIn,
  brokenConfirmLink,
  brokenUnsubscribeLink,
  confirmed,
  confirmPrompt,
  formErrors,
  notFound,
  serverError,
  unsubscribe,
  unsubscribed,
} from "../../src/content/copy";
import { brevoMockUrl, e2eWebhookSecret } from "../support/e2e-env";
import {
  brevoRequestsAbout,
  confirmFrom,
  expectNoSeriousA11yViolations,
  linkFrom,
  mailsTo,
  saveScreen,
  signUp,
  uniqueEmail,
  useFreshNetwork,
  viewports,
  waitForMail,
} from "./helpers";

async function contactExists(email: string): Promise<boolean> {
  const state = (await (await fetch(`${brevoMockUrl}/__mock/state`)).json()) as {
    contacts: Record<string, unknown>;
  };
  return email in state.contacts;
}

test.beforeEach(async ({ page }) => {
  await useFreshNetwork(page);
});

test("sign up, open the link, confirm twice, then unsubscribe and get deleted", async ({
  page,
}) => {
  const email = uniqueEmail("flow");
  await signUp(page, email, "Alex");
  const confirmation = await waitForMail(email, "Confirm your spot on the Velve waitlist");
  const link = linkFrom(confirmation, "/confirm");
  expect(await contactExists(email)).toBe(false);
  const requestsBeforeOpening = await brevoRequestsAbout(email);

  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: confirmPrompt.title })).toBeVisible();
  await expect(page.getByText(confirmPrompt.body)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: confirmPrompt.confirm })).toBeVisible();
  expect(await brevoRequestsAbout(email)).toBe(requestsBeforeOpening);
  expect(await contactExists(email)).toBe(false);

  await page.getByRole("button", { name: confirmPrompt.confirm }).click();
  await expect(page.getByRole("heading", { name: "You're in, Alex" })).toBeFocused();
  await expect(page.getByText(confirmed.body)).toBeVisible();
  expect(await contactExists(email)).toBe(true);

  await confirmFrom(page, link);
  await expect(page.getByRole("heading", { name: alreadyIn.title })).toBeFocused();

  const welcome = await waitForMail(email, "You're on the Velve waitlist");
  expect(welcome.text).toContain("Hey Alex,");
  await page.goto(linkFrom(welcome, "/unsubscribe"));
  await expect(page.getByRole("heading", { name: unsubscribe.title })).toBeVisible();
  await page.getByRole("button", { name: unsubscribe.confirm }).click();
  await expect(page.getByRole("heading", { name: unsubscribed.title })).toBeFocused();
  expect(await contactExists(email)).toBe(false);
});

test("a replayed confirmation POST is idempotent and other sites cannot send one", async ({
  page,
  request,
}) => {
  const email = uniqueEmail("replay");
  await signUp(page, email, "Sam");
  const link = linkFrom(
    await waitForMail(email, "Confirm your spot on the Velve waitlist"),
    "/confirm",
  );
  const token = link.split("/").pop()!;
  const post = (fetchSite: string) =>
    request.post("/api/confirm", {
      data: { token },
      headers: { "sec-fetch-site": fetchSite, "x-forwarded-for": "10.201.0.1" },
    });

  const foreign = await post("cross-site");
  expect(foreign.status()).toBe(403);
  expect(await contactExists(email)).toBe(false);

  const first = await post("same-origin");
  expect(first.status()).toBe(200);
  expect(await first.json()).toEqual({ status: "confirmed", firstName: "Sam" });
  await waitForMail(email, "You're on the Velve waitlist");

  const replay = await post("same-origin");
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toEqual({ status: "alreadyListed" });
  expect(await contactExists(email)).toBe(true);
  const welcomes = (await mailsTo(email)).filter(
    (mail) => mail.subject === "You're on the Velve waitlist",
  );
  expect(welcomes).toHaveLength(1);
});

test("a rate-limited confirmation says so under the button and allows a retry", async ({
  page,
  request,
}) => {
  const email = uniqueEmail("limited");
  await signUp(page, email);
  const link = linkFrom(
    await waitForMail(email, "Confirm your spot on the Velve waitlist"),
    "/confirm",
  );
  const network = { "x-forwarded-for": "10.203.0.1" };
  await page.setExtraHTTPHeaders(network);
  await page.goto(link);
  for (let attempt = 0; attempt < 29; attempt += 1) {
    await request.get("/unsubscribe/not-a-token", { headers: network });
  }
  const confirmButton = page.getByRole("button", { name: confirmPrompt.confirm });
  await confirmButton.click();
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText(formErrors.rateLimited);
  await expect(confirmButton).toBeEnabled();
  await expect(confirmButton).toHaveAttribute(
    "aria-describedby",
    (await alert.getAttribute("id"))!,
  );
  expect(await contactExists(email)).toBe(false);
  await expectNoSeriousA11yViolations(page);
});

test("link pages send no referrer to other sites", async ({ page }) => {
  for (const path of ["/confirm/broken-token", "/unsubscribe/broken-token"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
  }
});

test("one-click unsubscribe deletes without a question", async ({ page, request }) => {
  const email = uniqueEmail("oneclick");
  await signUp(page, email);
  await confirmFrom(
    page,
    linkFrom(await waitForMail(email, "Confirm your spot on the Velve waitlist"), "/confirm"),
  );
  const welcome = await waitForMail(email, "You're on the Velve waitlist");
  const response = await request.post(`/api${linkFrom(welcome, "/unsubscribe")}`, {
    form: { "List-Unsubscribe": "One-Click" },
  });
  expect(response.status()).toBe(200);
  expect(await contactExists(email)).toBe(false);
});

test("Brevo unsubscribe webhooks delete the contact", async ({ page, request }) => {
  const email = uniqueEmail("webhook");
  await signUp(page, email);
  await confirmFrom(
    page,
    linkFrom(await waitForMail(email, "Confirm your spot on the Velve waitlist"), "/confirm"),
  );
  await expect(page.getByRole("heading", { name: confirmed.title, exact: true })).toBeVisible();
  expect(await contactExists(email)).toBe(true);
  const rejected = await request.post("/api/webhooks/brevo", {
    data: { event: "unsubscribe", email },
    headers: { authorization: "Bearer wrong" },
  });
  expect(rejected.status()).toBe(401);
  const response = await request.post("/api/webhooks/brevo", {
    data: { event: "unsubscribe", email },
    headers: { authorization: `Bearer ${e2eWebhookSecret}` },
  });
  expect(response.status()).toBe(200);
  expect(await contactExists(email)).toBe(false);
});

test("a failing upstream shows the generic error page", async ({ page }) => {
  const email = uniqueEmail("upstream");
  await signUp(page, email);
  const link = linkFrom(
    await waitForMail(email, "Confirm your spot on the Velve waitlist"),
    "/confirm",
  );
  await page.goto(link);
  await fetch(`${brevoMockUrl}/__mock/fail?count=1&matching=${encodeURIComponent(email)}`);
  await page.getByRole("button", { name: confirmPrompt.confirm }).click();
  await expect(page.getByRole("heading", { name: serverError.title })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/brevo|stack|Error:|confirmation_failed/i);
});

test("link routes are rate limited per network", async ({ request }) => {
  const headers = { "x-forwarded-for": "10.200.0.1" };
  let last = 0;
  for (let attempt = 0; attempt < 31; attempt += 1) {
    last = (await request.get("/unsubscribe/not-a-token", { headers })).status();
  }
  expect(last).toBe(429);
});

for (const viewport of viewports) {
  test.describe(`message pages at ${viewport.width}px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("confirm question, confirmed and already listed", async ({ page }) => {
      const email = uniqueEmail(`pages${viewport.width}`);
      await signUp(page, email);
      const link = linkFrom(
        await waitForMail(email, "Confirm your spot on the Velve waitlist"),
        "/confirm",
      );
      await page.goto(link);
      const confirmButton = page.getByRole("button", { name: confirmPrompt.confirm });
      await expect(confirmButton).toBeVisible();
      const buttonBox = await confirmButton.boundingBox();
      expect(buttonBox!.height).toBe(viewport.width < 720 ? 48 : 40);
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `confirm-${viewport.width}`);
      await confirmButton.click();
      await expect(page.getByRole("heading", { name: confirmed.title, exact: true })).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: "Threads" })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `confirmed-${viewport.width}`);
      await confirmFrom(page, link);
      await expect(page.getByRole("heading", { name: alreadyIn.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `already-${viewport.width}`);
    });

    test("broken links, unsubscribe pages and 404", async ({ page }) => {
      await page.goto("/confirm/broken-token");
      await expect(page.getByRole("heading", { name: brokenConfirmLink.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `confirm-invalid-${viewport.width}`);

      await page.goto("/unsubscribe/broken-token");
      await expect(page.getByText(brokenUnsubscribeLink.body.split("hello@")[0]!)).toBeVisible();
      await expect(page.getByRole("link", { name: "hello@velve.dev" }).first()).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `unsubscribe-invalid-${viewport.width}`);

      await page.goto("/unsubscribed");
      await expect(page.getByRole("heading", { name: unsubscribed.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `unsubscribed-${viewport.width}`);

      const response = await page.goto("/nothing-here");
      expect(response?.status()).toBe(404);
      await expect(page.getByText(notFound.eyebrow)).toBeVisible();
      await expect(page.getByRole("heading", { name: notFound.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `not-found-${viewport.width}`);
    });

    test("server error", async ({ page }) => {
      const email = uniqueEmail(`broken${viewport.width}`);
      await signUp(page, email);
      const link = linkFrom(
        await waitForMail(email, "Confirm your spot on the Velve waitlist"),
        "/confirm",
      );
      await page.goto(link);
      await fetch(`${brevoMockUrl}/__mock/fail?count=1&matching=${encodeURIComponent(email)}`);
      await page.getByRole("button", { name: confirmPrompt.confirm }).click();
      await expect(page.getByRole("heading", { name: serverError.title })).toBeVisible();
      await expect(page.getByText(serverError.body)).toBeVisible();
      await expect(page.getByRole("link", { name: serverError.back })).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `server-error-${viewport.width}`);
    });

    test("unsubscribe question", async ({ page }) => {
      const email = uniqueEmail(`ask${viewport.width}`);
      await signUp(page, email);
      await confirmFrom(
        page,
        linkFrom(await waitForMail(email, "Confirm your spot on the Velve waitlist"), "/confirm"),
      );
      await page.goto(
        linkFrom(await waitForMail(email, "You're on the Velve waitlist"), "/unsubscribe"),
      );
      const confirmButton = page.getByRole("button", { name: unsubscribe.confirm });
      const stay = page.getByRole("link", { name: unsubscribe.stay });
      await expect(confirmButton).toBeVisible();
      const [buttonBox, stayBox] = [await confirmButton.boundingBox(), await stay.boundingBox()];
      if (viewport.width < 720) expect(stayBox!.y).toBeGreaterThan(buttonBox!.y);
      else expect(stayBox!.y).toBe(buttonBox!.y);
      await expectNoSeriousA11yViolations(page);
      await saveScreen(page, `unsubscribe-${viewport.width}`);
    });
  });
}
