// Turns a confirmation link into a listed contact.
import "server-only";
import { buildWelcomeMail, siteLinks } from "../../emails/mails.ts";
import { greetingFor } from "@/lib/name";
import { BrevoError } from "./brevo";
import { isCrossSite } from "./fetch-site";
import { createUnsubscribeToken, readConfirmToken, type SignupClaim } from "./link-tokens";
import { logEvent } from "./log";
import { jsonResponse, readJsonBody } from "./responses";
import type { Services } from "./services";

export type ConfirmOutcome =
  { kind: "confirmed"; firstName: string } | { kind: "alreadyListed" } | { kind: "invalidLink" };

function brevoDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

const maxConfirmBodyBytes = 4 * 1024;
const confirmationsInFlight = new Map<string, Promise<ConfirmOutcome>>();

function readClaim(token: string, services: Services, now: number): SignupClaim | null {
  const { config } = services;
  const claim = readConfirmToken(token, config.tokenKey, now, config.limits.confirmTokenTtlSeconds);
  if (claim === null) logEvent("confirm_link_invalid");
  return claim;
}

export function isValidConfirmToken(token: string, services: Services): boolean {
  return readClaim(token, services, services.now()) !== null;
}

function tokenFrom(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  const { token } = body as Record<string, unknown>;
  return typeof token === "string" ? token : "";
}

export async function handleConfirm(request: Request, services: Services): Promise<Response> {
  if (isCrossSite(request.headers)) {
    logEvent("confirm_rejected", "cross_site");
    return jsonResponse(403, { error: "cross_site" });
  }
  const token = tokenFrom(await readJsonBody(request, maxConfirmBodyBytes));
  const outcome = await confirmSignup(token, services);
  switch (outcome.kind) {
    case "invalidLink":
      return jsonResponse(400, { error: "invalid_link" });
    case "confirmed":
      return jsonResponse(200, { status: "confirmed", firstName: outcome.firstName });
    case "alreadyListed":
      return jsonResponse(200, { status: "alreadyListed" });
  }
}

export async function confirmSignup(token: string, services: Services): Promise<ConfirmOutcome> {
  const now = services.now();
  const claim = readClaim(token, services, now);
  if (claim === null) return { kind: "invalidLink" };

  const running = confirmationsInFlight.get(claim.email);
  if (running !== undefined) {
    await running;
    logEvent("contact_already_listed");
    return { kind: "alreadyListed" };
  }
  const confirmation = listContact(claim, now, services);
  confirmationsInFlight.set(claim.email, confirmation);
  try {
    return await confirmation;
  } finally {
    confirmationsInFlight.delete(claim.email);
  }
}

async function listContact(
  claim: SignupClaim,
  now: number,
  services: Services,
): Promise<ConfirmOutcome> {
  const { config } = services;
  if (await services.brevo.isOnList(claim.email, config.brevo.listId)) {
    logEvent("contact_already_listed");
    return { kind: "alreadyListed" };
  }

  const greeting = greetingFor(claim.firstName, claim.email);
  await services.brevo.addToList(claim.email, config.brevo.listId, {
    ...(claim.firstName === "" ? {} : { FIRSTNAME: claim.firstName }),
    GREETING: greeting,
    SIGNUP_AT: brevoDate(claim.signedUpAt),
    CONFIRMED_AT: brevoDate(now),
    CONSENT_VERSION: claim.consentVersion,
  });
  logEvent("contact_confirmed");
  services.defer(() => sendWelcome(claim.email, greeting, services));
  return { kind: "confirmed", firstName: claim.firstName };
}

async function sendWelcome(email: string, greeting: string, services: Services) {
  const { config } = services;
  if (!services.sendCap.take(services.now()).allowed) {
    logEvent("send_cap_reached", "welcome");
    return;
  }
  const unsubscribeUrl = `${config.siteUrl}/unsubscribe/${createUnsubscribeToken(email, config.tokenKey)}`;
  const mail = buildWelcomeMail(greeting, unsubscribeUrl, siteLinks(config.siteUrl));
  try {
    await services.brevo.sendMail({
      to: { email },
      sender: { email: config.brevo.senderEmail, name: config.brevo.senderName },
      replyTo: config.brevo.replyTo,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      tag: "welcome",
    });
    logEvent("welcome_mail_sent");
  } catch (error) {
    logEvent("welcome_mail_failed", error instanceof BrevoError ? error.code : "unknown");
  }
}
