# Contributing

Thanks for looking. Velve is pre-launch and built by two people in their spare time, so every issue and pull request helps. We answer within a week, not always with a fix, but always with a reply. Security issues go through [`SECURITY.md`](SECURITY.md), not through public issues.

How the app works is described in [`docs/guide/`](docs/guide/README.md), and why it works that way in [`docs/decisions.md`](docs/decisions.md). This page lists the rules every change follows.

## Ground rules

- Everything in the repository is English: code, docs, commits and UI.
- Nothing in the browser may contact a third party, set a cookie or write to storage. Brevo, reached from the server only, is the single external service.
- Never print, log or paste a secret, a token, an email address, a name or an IP address.
- Use whatever tools you like. You are responsible for every line you submit and should be able to explain it. Pull requests nobody has read are not merged.

## Design source

The look of the site follows a design canvas and the Velve Design System, which the maintainer keeps outside this repository because they describe unreleased product details. The repository holds a derived specification in [`docs/design/README.md`](docs/design/README.md), plus the tokens and the logo mark. A maintainer with access may save the raw source under `docs/design/source/` for comparison. Git ignores that folder, and nothing from it is committed except the tokens and the logo mark. For looks the design wins, for behaviour and copy `src/content/copy.ts` wins.

## Code style

- No comments in code. Rename and restructure until a function explains itself. At most one single-line header comment per file, ten words or fewer, saying what the file does. `pnpm comments:lint` enforces this, including in tests, scripts, CSS, hooks, workflows and Dockerfiles.
- TypeScript strict with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. No `any` and no `eslint-disable`: inline ESLint configuration is switched off.
- No unused exports, files or dependencies (`knip`).
- All user-facing strings live in `src/content/copy.ts`, `src/content/legal.ts` and `emails/`. Approved strings are listed in `scripts/approved-copy.json` and only change after the maintainer agrees. The phrases listed in `scripts/copy-lint.ts` are never used.
- Every secret and every tunable value, including all rate limits, comes from the environment. Code may hold safe defaults for non-secret values only. `.env.example` lists keys without values, and no `.env*` file is ever committed. `pnpm secrets:lint` enforces both.

## Commits

- Conventional Commits in English and the imperative: `feat:` `fix:` `refactor:` `chore:` `docs:` `test:` `ci:` `build:` `perf:` `security:` `revert:`.
- One change per commit, a subject under about 72 characters that says what changes, and a body that says why. No body line starts with `word:`.
- Commits contain only the change: no tool trailers or footers (`Co-Authored-By`, `Signed-off-by`, session links, "Generated with" lines), no tool attribution, no emoji and no git notes.
- Every commit builds on its own and keeps every gate green. No work-in-progress commits.
- History is never rewritten: no rebase of pushed branches, no amend, no force push. Fix mistakes with a new commit.
- Author and committer of every commit, merges included, are the identity you set in `velve.identity`. Commits are not signed. Before pushing, check them:

  ```
  git log origin/main..HEAD --format='%an <%ae> | %cn <%ce>' | sort | uniq -c
  ```

## Hooks

The repository ships a pre-push hook that checks commit identities, refuses trailer-like lines and runs every gate. Turn it on once per clone:

```
git config core.hooksPath .githooks
git config velve.identity 'Your Name <you@example.com>'
git config commit.gpgsign false
```

The identity you set there must match the author and committer of every commit you push.

Git hands a hook `GIT_DIR` and other `GIT_*` variables that point at the real repository, and the unit tests run inside the hook. A unit test that runs git or a script that runs git must therefore use `sandboxGit` or `sandboxEnv` from `tests/support/sandbox-git.ts`, which drop those variables. `tests/support/git-guard.ts` fails any test file in which git ran with the inherited environment.

## Branches and pull requests

- Never work directly on `main`. It changes only through a merged pull request.
- Branch prefixes: `feat/` `fix/` `refactor/` `chore/` `docs/` `test/` `ci/` `perf/` `security/` `deps/` `migration/`, followed by a concrete kebab-case name (`fix/confirm-link-expiry`, not `fix/link`).
- Larger work uses a collecting branch: sub-branches merge into it, and it goes to `main` as one pull request. Parallel branches each get their own worktree, removed together with the local branch after the merge.
- A pull request body covers what changed, why, how to test it, and a "Commit identity" section with the output of the identity check. It carries no attribution footer.
- Pull requests are merged through GitHub only, by the maintainer.

## Review

Every building block is reviewed by someone who did not write it, working from the requirement and the diff rather than the author's summary. The review checks:

1. The requirement is met, including every state, the breakpoints 375, 768 and 1280 px, and the copy word for word against `src/content/copy.ts` and `scripts/approved-copy.json`.
2. No dead code, no `any`, no `eslint-disable`, no comments except the header line.
3. Error paths reveal nothing: no stack traces, no upstream names such as Brevo, and no answer that tells whether an address is on the list.
4. Privacy: no browser request to a third-party origin, no cookies, no storage, and no email addresses, names, IPs or tokens in logs.
5. Abuse: rate limits apply and cannot be bypassed, and no input can turn our mail into spam.
6. Accessibility: real labels, visible focus, everything reachable by keyboard, reduced motion respected.
7. Secrets and tunables come from the environment, and nothing secret is committed.
8. Docs are updated.

For every deviation, first write a test that fails, then the fix, then run `pnpm verify`. A larger fix gets another fresh review. Every new check must fail on a planted defect before its green counts.

## Gates

`pnpm verify` runs every gate except the container image. The pre-push hook runs it before every push, and a branch is pushed or merged only when every gate is green.

| Gate                                        | Command              |
| ------------------------------------------- | -------------------- |
| Format                                      | `pnpm format:check`  |
| Lint and unused code                        | `pnpm lint`          |
| Types                                       | `pnpm typecheck`     |
| Comments                                    | `pnpm comments:lint` |
| Secrets                                     | `pnpm secrets:lint`  |
| Copy                                        | `pnpm copy:lint`     |
| Unit                                        | `pnpm test`          |
| Mails                                       | `pnpm emails:check`  |
| Build and legal placeholders                | `pnpm build`         |
| End to end, accessibility, privacy, headers | `pnpm e2e`           |
| Container image                             | `pnpm docker:check`  |

`pnpm docker:check` needs a Docker daemon. CI runs it as its own job, so run it locally whenever you change `Dockerfile.dokploy`, `.dockerignore` or the build output. Locally, Playwright can use a preinstalled Chromium through `PLAYWRIGHT_CHROMIUM_PATH`.

CI runs on every pull request and every push to `main`. Its job `ci-passed` succeeds only when every other CI job succeeded, and it is the status check to require for `main` (ADR 25). A red gate is never skipped or weakened.

## Docs

- `README.md` stays about one screen long: the centred 96 × 96 PNG logo (no SVG, no `<picture>`), the name as a centred heading, the bold slogan, centred shields.io badges in the default style (no angle brackets in alt texts, no CI badge until CI is reliably green), a single centred link to velve.dev instead of a link bar, a `---` rule, then what the project is, what works and what is not built, the keys to back up, operating conditions, further reading and the licence. Setup and run instructions are not part of it.
- `docs/guide/` explains in full sentences, `docs/architecture/` holds the diagrams, `docs/details/` holds reference tables, and `docs/decisions.md` holds decision records. Records are only appended: a new record supersedes an old one by saying so.

## Operating rules

The app runs as one Scaleway Serverless Container in `nl-ams`, operated by Levo Studio, as described in [`docs/guide/scaleway.md`](docs/guide/scaleway.md).

- Port 8674 everywhere: locally, in the build, the Dockerfile and the container settings. Never 3000.
- `GET /api/health` touches no dependency and always answers 200. The container health check uses it. `GET /api/health/detailed` checks Brevo behind a bearer token and reveals no hosts, credentials or stack traces.
- The image is built from `Dockerfile.dokploy`: three stages, base images pinned by digest, a non-root user, no secrets or credential build arguments, no proxy labels or networks. `.dockerignore` keeps out `.env*`, `.git`, `node_modules`, `.next`, test reports and build artefacts.
- The client address comes from `X-Real-IP`, set by Scaleway. The last `X-Forwarded-For` entry is only a fallback.
- The rate limiters live in memory, so the container runs with exactly one instance.
- Hosting stays in the EU: no AWS, GCP, Azure, Vercel or Supabase. Brevo is the one deliberate exception, as the EU mail and list provider.

## Ask the maintainer first

- Anything that changes the Brevo account: lists, attributes, settings, webhooks, campaigns or API keys.
- Changes to the Scaleway container, its secrets, the registry or the DNS records, and any write against production.
- Adding a service, domain or package that contacts a third party at runtime.
- Changing legal texts or approved copy.
- A mail test result that contradicts a sentence in the copy or the privacy policy.
- A rule that cannot be met technically: explain the problem and propose a way out.
