# Guide

This guide explains how the waitlist works for someone who is new to the code. Reference tables live in [`docs/details/reference.md`](../details/reference.md), decisions in [`docs/decisions.md`](../decisions.md), and the diagrams in [`docs/architecture/`](../architecture/README.md).

## The idea in one paragraph

A visitor leaves an email address and, if they like, a first name. Nothing is stored at that moment. The server seals the address, the name, the time and the consent version into an encrypted link and sends it in a confirmation mail through Brevo. Only when the person opens the link and presses Confirm does the address become a contact on the Brevo list, and from then on Brevo is the only place it lives. Leaving the list, whichever way it happens, deletes the contact.

## Where things are

| Path              | What it holds                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `src/app/`        | Pages and API routes. The App Router maps folders to URLs.                                           |
| `src/components/` | The page shell, form, notices and message pages.                                                     |
| `src/content/`    | Every user-facing string (`copy.ts`) and the legal texts (`legal.ts`).                               |
| `src/lib/`        | Code shared by browser and server: email checks, name cleaning, analytics.                           |
| `src/server/`     | Server-only code: configuration, tokens, limits, the Brevo client, the flows.                        |
| `src/proxy.ts`    | Runs before every request: security headers, nonce, link and analytics limits, server action probes. |
| `emails/`         | Mail copy, the table layout, and the generated Brevo update template.                                |
| `scripts/`        | The custom gates and asset rendering.                                                                |
| `tests/`          | Vitest unit tests, Playwright end-to-end tests and the Brevo mock.                                   |

## Signing up

The page is rendered per request because it embeds two things: a fresh CSP nonce and a sealed form token holding the render time. When someone submits, `POST /api/subscribe` first checks the daily send cap, then the per-network limit, then the address. Sign-ups that another site's page sends from a visitor's browser, recognised by a `Sec-Fetch-Site` header other than `same-origin`, get the normal success answer and no mail. So do bots that fill the hidden `website` field, submit faster than `MIN_FORM_SECONDS` or send no valid form token, and so does the second sign-up for the same mailbox within `CONFIRM_MAIL_INTERVAL_SECONDS`, where plus tags and Gmail dots count as the same mailbox. The confirmation mail goes out after the response, so every outcome answers in the same time.

## Confirming

`/confirm/<token>` opens the sealed link. Opening it changes nothing: the server only checks the token, without asking Brevo anything. A broken or expired link shows its own page. A valid one shows "Confirm your email" with a Confirm button, so a mail scanner that fetches the link cannot confirm on the person's behalf. The button posts the token in the body to `POST /api/confirm` on the same origin. Requests that another site starts, recognised by a `Sec-Fetch-Site` header other than `same-origin`, get 403. The endpoint checks the token again and asks Brevo whether the address is already on the list. If it is, the page says "You're already in". If not, the contact is created with `GREETING`, `SIGNUP_AT`, `CONFIRMED_AT`, `CONSENT_VERSION` and the first name if one was given, the welcome mail is sent, and the page says "You're in". A repeated or simultaneous POST with the same token is answered with "You're already in" and writes nothing again. Both the page and the endpoint count against the per-network link limit.

## Leaving

The welcome mail links to `/unsubscribe/<token>`, which asks once and then deletes the contact through Brevo. A `POST` to `/api/unsubscribe/<token>` deletes without asking, for mail clients that support one-click unsubscribe. Update mails are Brevo campaigns, which must use Brevo's own unsubscribe link. Brevo's unsubscribe page redirects to `/unsubscribed`, and Brevo's webhook calls `/api/webhooks/brevo`, which deletes the contact. The [Brevo guide](brevo.md) lists every setting this needs.

## Protection

Limits apply at three levels in the app: per network for sign-ups, per mailbox for confirmation mails, and per day for all mails together. The client address comes from `X-Real-IP`, which Scaleway sets. Link, webhook and analytics routes have their own per-network limits in the proxy. Network keys are HMACs of the client address with a salt that changes every UTC day, and IPv6 addresses count per /64. Raw addresses, names, emails and tokens are never stored or logged. The logs only carry event names and stable codes.

The app has no server actions. Scanners still send requests with a `Next-Action` header to find them, so the proxy answers every such request with an empty 404 before Next sees it, on every path including the static assets, and logs `server_action_probe` without path, address or header value.

Every page gets a nonce-based content security policy without `unsafe-inline`, and so does every path that only looks like a static asset. The end-to-end suite fails on any request to another origin, any cookie, any browser storage and any policy violation.

## Analytics

Umami runs on Scaleway as well, operated by Levo Studio, and the server reaches it over HTTPS. The browser loads `/stats/script.js` and posts to `/stats/api/send` on our own origin, and the server relays to Umami without the client address. Automatic tracking is off: the page sends page views with token paths reduced to `/confirm` and `/unsubscribe`, plus the events `signup_submitted` and `signup_confirmed`, without properties. The relay refuses anything else, including events for any other Umami website, limits each network to `ANALYTICS_LIMIT_PER_IP` events per window, and never passes an error from Umami on to the browser.

## Mails

The confirmation and welcome mails are rendered on the server as dark table HTML with inline styles and a plain text version. The update template is generated from the same layout with `pnpm emails:build` into `emails/update.html`, and `pnpm emails:check` fails when it is out of date, when an image comes from a foreign server, when a tracking parameter appears or when an unsubscribe link is missing. The [Brevo guide](brevo.md) explains how to use the template.

## Configuration

Every secret and every tunable comes from the environment. `.env.example` lists the keys, [`docs/details/reference.md`](../details/reference.md) explains each one with its default, and the [Scaleway guide](scaleway.md) says where they go.

## Gates

`pnpm verify` runs formatting, ESLint and knip, TypeScript, the comment, secret and copy checks, unit tests, the mail check, the production build with its legal guard, and the end-to-end suite with accessibility, privacy and header checks. The pre-push hook runs it before every push. `pnpm docker:check` builds and starts the image and runs in CI.

CI runs on every pull request and on every push to `main`. Its jobs:

- **`verify`** installs the locked dependencies and runs `pnpm verify`: formatting, lint and unused code, types, the comment, secret and copy checks, unit tests, the mail check, the production build and the end-to-end suite with its accessibility, privacy and header checks.
- **`image`** runs `pnpm docker:check`. It builds the production image, starts it, waits for a healthy container health check and fails if the container runs as root.
- **`audit`** runs `pnpm audit --prod --audit-level=high` against the lockfile and fails on a high or critical advisory in a runtime dependency. It retries twice so a registry hiccup does not turn CI red.
- **`ci-passed`** waits for all of the above with `if: always()` and fails unless every one of them succeeded, so a failed, cancelled or skipped job blocks it. It is the one status check to require in the ruleset for `main`, together with pull requests. A new CI job joins its `needs` list, and `tests/unit/ci-workflow.test.ts` fails when one is missing, so the required check never has to change.

The deploy workflow does not run on a push:

- **Gate:** it starts when CI completes on `main` and only deploys when that run was a push and concluded with success. It checks out exactly the commit CI tested, so a red or cancelled CI run never reaches production.
- **One at a time:** the concurrency group `deploy` never runs two deploys in parallel and never cancels one that is running.
- **Smoke check:** after Scaleway reports the new image as ready, the job calls the public `GET /api/health` on `https://velve.dev` and fails unless it ends with exactly 200 within six attempts, following redirects. The route needs no token, so nothing secret reaches the log.

`tests/unit/deploy-gate.test.ts` holds the workflow to these rules.

Once a week Dependabot opens pull requests for new versions of the actions, the npm packages and the Node base image. They run through the same CI as every other pull request before the owner merges them.
