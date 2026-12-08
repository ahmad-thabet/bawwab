# Changelog

All notable changes to Bawwab. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[semantic versioning](https://semver.org/).

## [0.2.0] - 2026-12-09

"Ready to sell": guests can reply, sharing is one tap, public routes are
rate-limited, password resets can go by email, clients can upload images,
and the whole flow is covered by browser e2e in CI.

### Added

- **RSVP on personal links** (alpha.1): guests answer yes/no with party
  size and a note on their `/g/{code}` link, editable until an optional
  deadline; event settings in the editor; RSVP badges and counts on the
  guest list; RSVP columns in the CSV export; packages can gate the
  feature.
- **Share helpers** (alpha.2): per-guest copy-message button and WhatsApp
  (wa.me) button with EN/AR templates, built client-side so guest names
  never appear in public URLs.
- **Rate limiting** (alpha.3): Postgres-backed fixed-window limits on
  `/i/*` and `/g/*` (100/min, 429 + Retry-After), sign-in and password
  endpoints (3 per 10 s), and RSVP submissions (10/min). Keys are
  HMAC-SHA256 peppered with `AUTH_SECRET`; raw IPs are never stored.
- **Optional email adapter** (alpha.4): Resend or SMTP, off by default;
  admin password resets can email the new temporary password. See
  docs/email.md.
- **Image uploads** (alpha.5): clients upload images into template image
  fields (JPEG/PNG/WebP/GIF, 5 MB per file); packages carry an uploads
  flag and storage budget, enforced server-side. Production needs the
  operator's `BLOB_READ_WRITE_TOKEN` (Vercel Blob).
- **Playwright e2e in CI** (alpha.6): `pnpm test:e2e` covers login,
  create, publish, guest open and RSVP submission in Chromium.
- **Backup/restore doc** (alpha.7): docs/backup.md covers Neon
  point-in-time restore, pg_dump backups, restoring to a fresh Neon
  project, and a restore drill checklist.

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
