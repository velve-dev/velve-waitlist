# Roadmap

## Before launch

- [ ] Brevo set up as in [`docs/guide/brevo.md`](docs/guide/brevo.md): per-contact tracking consent (the privacy policy says opens and clicks are only counted anonymously), transactional retention, the list and its attributes, a scoped API key, both unsubscribe webhooks and the custom unsubscribe page.
- [ ] Mail test done and recorded in [`docs/guide/brevo.md`](docs/guide/brevo.md), including Apple Mail, Gmail and Outlook.
- [ ] Set `SITE_INDEXABLE=true` on the Scaleway container. The legal review list in the code is empty.
- [ ] Decide ADR 3: the two colours raised for contrast.
- [ ] Umami website created and its ID set on the container.
- [ ] Require the status check `ci-passed` for `main` in the repository settings (ADR 25).

## Later

- [ ] ALTCHA, self-hosted proof of work, if bots get through the honeypot and fill-time check.
- [ ] A shared store in the EU before running more than one instance.
