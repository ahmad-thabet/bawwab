# Changelog

All notable changes to Bawwab. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[semantic versioning](https://semver.org/).

## [0.1.0] - 2026-12-09

First public release. Bawwab is a self-hostable digital invitation
system: clients build invitations from templates and share them as a
public link or per-guest personal links, and operators sell the service
through packages with server-enforced limits.

### Added

- **Auth and roles** (alpha.1): Better Auth with argon2id, admin/client
  roles, locked `/setup` first-admin flow gated by `SETUP_TOKEN`, backup
  `pnpm create-admin`. Public signup disabled.
- **Templates and editor** (alpha.2-3): code-based templates (component
  + manifest), `wedding-classic` and `birthday-fun`, live preview,
  Zod-validated localized content.
- **Events and publishing** (alpha.4-5): event CRUD scoped by owner,
  publish/unpublish with content re-validation, public invitation pages
  at `/i/{slug}` (`noindex`, no third-party scripts).
- **Guests and personal links** (alpha.6): guest management, CSV and
  paste import, per-guest personal links at `/g/{code}` with personal
  greetings, revoke and regenerate, CSV export.
- **Open tracking** (alpha.7): server-side first/last opened and open
  count per guest, preview-bot filtering (WhatsApp, Telegram, Facebook,
  Slack, ...). No cookies, no IP storage, no fingerprinting.
- **Packages and limits** (alpha.8): packages and subscriptions,
  `assertWithinLimit` enforced on every create/import/publish, template
  allow-lists and feature flags (personal links, CSV import), seeded
  default Free package, grace on expiry (links keep working, new content
  blocked), dashboard usage meter.
- **Admin area** (alpha.9): client onboarding (create, reset password,
  disable), package management and assignment, template enable/disable,
  site settings, usage overview, audit log.
- **i18n and docs** (alpha.10): complete en + ar message catalogs with a
  parity test, RTL via logical CSS throughout, deployment/template/i18n/
  architecture guides, full README with Deploy to Vercel button,
  CONTRIBUTING/SECURITY/CODE_OF_CONDUCT, issue and PR templates, demo
  seed (`pnpm db:seed`).

### Known limitations and deferred items

These are deliberately out of scope for v0.1 (see docs/plan.md, "Later"):

- RSVP responses (data model leaves room).
- Payment providers (charging is manual: the operator assigns packages).
- Client self-signup (clients are admin-created in the MVP).
- Custom domains per client.
- Email/WhatsApp sending of links (clients copy and share links
  themselves).
- Template marketplace / visual template builder (templates are code).
- Analytics charts (the admin overview shows totals only).
- Image uploads use external URLs; Vercel Blob storage is optional and
  not yet wired.
- Browser e2e tests (Playwright) are not in CI yet; coverage is unit +
  integration tests against real Postgres.

### Upgrade notes

- Migrations run automatically in the Vercel build; `0004`/`0005` seed a
  default Free package assigned implicitly to all existing users.
- Guest invitation links are public: make sure Vercel **Deployment
  Protection** is off for production.

[0.1.0]: https://github.com/ahmad-thabet/bawwab/releases/tag/v0.1.0
