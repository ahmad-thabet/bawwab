# Changelog

All notable changes to Bawwab. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[semantic versioning](https://semver.org/).

## [0.14.0] - 2026-12-20

"Smoother Door":

### Added
- Door connectivity, pending check-ins, last successful offline sync, and
  retry feedback (#185).
- Keyboard-accessible calendar download after a Yes RSVP in English and
  Arabic, with no guest identity in the file (#186).

### Documentation
- A preview-only plan for a future nonce-based CSP (#164). The current policy,
  production settings and providers are unchanged. Physical device and calendar
  app checks remain unverified.

## [0.13.2] - 2026-12-20

"Hardening":

### Fixed
- Disabling a client account and deleting an admin-owned event require fresh
  password or enrolled second-factor confirmation (#160).

### Documentation
- Explain guest-link codes, retention, redaction and log access (#159).
- Document optional sender DNS setup and test delivery (#163). No providers
  were activated. Physical authenticator and phone checks remain unverified.

## [0.13.1] - 2026-12-20

"Door Ready":

### Fixed
- One check-in per guest when offline scanners reconnect, with the earliest valid
  scan time and the original arrival count. Rejected offline scans are visible
  to door staff for host review (#180, #181).
- Event creation and guest imports stay within package limits when requests
  overlap (#182).
- Better Arabic and English mobile RSVP keyboard feedback, and offline QR
  scanning without a native barcode reader (#184).

### Tests
- Bilingual preview parity for all templates, stable publish/edit links, and
  360 px door and RSVP browser fixtures (#183, #184).
- Physical iPhone and Android checks are not yet verified.

## [0.13.0] - 2026-12-10

### Added
- Preview an invitation template in English or Arabic before creating an event.
  The sample opens separately so the event form stays intact. Admins can also
  open previews from the template list (#175).

## [0.12.3] - 2026-12-10

### Fixed
- The admin panel fits narrow screens in English and Arabic. Its scrollable
  mobile menu includes account controls, and forms and actions are easier to tap (#174).

## [0.12.2] - 2026-12-10

### Fixed
- Dependency audit is green again: postcss forced to >= 8.5.23 (two high
  advisories reaching it through next) and zod upgraded to ^4.6.6 (high
  memory-exhaustion advisory), via overrides in pnpm-workspace.yaml (#171).

## [0.12.1] - 2026-12-09

### Fixed
- Vercel build now runs `next build` first and applies migrations only after it succeeds, so a failed build never changes the database (#168).

## [0.12.0] - 2026-12-09

"Stable": hardening, audits and a recovery plan.

### Added

- Optional two-factor for admins: authenticator-app codes and backup codes,
  an Admin > Security page, and a setting to require it for every admin (off
  by default). Migration 0024.
- Accessibility checks: axe (WCAG 2 A and AA) runs in e2e on the landing page
  in both languages and on signed-in pages in light and dark mode.
- Page-weight budgets for the landing page and every invitation template
  (`docs/performance.md`).
- Security review (`docs/security-review.md`): each checklist item has a
  result, and the gaps are GitHub issues.
- Restore runbook and a tested restore drill on a throwaway Neon branch
  (`docs/backup.md`), environment variable reference
  (`docs/environment.md`) and an upgrade guide (`docs/upgrade.md`).

### Changed

- The Content-Security-Policy is enforced (it was report-only).
- Uploads and payment receipts are checked by file signature, not only by the
  type the browser reports. SVG stays refused.
- The last enabled admin can no longer be disabled.
- Landing eyebrow text and dark-mode form controls fixed for contrast.

### Notes

- Not done: Lighthouse scores (no tool in the build environment), EXIF
  stripping, image dimension cap, nonce-based CSP, admin password re-ask.
  Each is an open issue.
- The two-factor login step has no e2e test.
- Arabic strings are unreviewed.

## [0.11.0] - 2026-12-09

"Get paid and grow".

### Added

- Payments (manual only): admins define ways to pay with English and Arabic
  instructions; clients see them on a new Billing page and can send "I paid"
  with a method, reference and optional receipt image; admins accept (invoice
  marked paid) or reject with a reason. Both are audit-logged.
- Unique readable invoice reference (for example `BW-0007-K4F2`), a due date,
  an overdue list and an optional reminder email (works only when email is
  configured; at most once a week per invoice). Migration 0023.
- `PaymentMethod` interface around the manual flow, and
  `docs/payment-methods.md` on adding a provider. No provider is included.
- Template contributor kit: `pnpm template:new`, a required license note and
  EN/AR sample data in every manifest, an admin preview with dummy data, a
  checklist, and tests that fail when Arabic strings, a license note or sample
  data are missing.
- Three templates: baby shower, anniversary, Eid or Ramadan gathering. Own
  CSS, system fonts, no images.
- Landing page SEO: per-language title and description, canonical, hreflang,
  generated Open Graph image, structured data, sitemap (landing only) and
  robots rules. `/i`, `/g` and `/door` stay out of search.
- Light, dark and auto theme for the signed-in areas. Invitations are unchanged.

### Notes

- Arabic strings are unreviewed machine-assisted translations.
- Dark mode and the new templates were checked by tests only, not by eye.

## [0.10.0] - 2026-12-09

"At the door": check-in for events.

### Added

- QR code on each personal guest page. It is drawn on the server (`qrcode`
  package, no third-party calls) and holds the guest code only.
- Door staff link: one revocable link per event, no account. The token is
  stored hashed, shown once, replaced or revoked at any time, and expires two
  days after the event date start (the day after the event). Rate limited,
  audit entries for create and revoke. The door page sends no referrer, is not
  indexed or cached, and is the only page that may use the camera.
- Check-in screen: scan the QR code with the camera (browsers with
  BarcodeDetector), type a code, or search by name. Distinct results for
  valid, already checked in, revoked, wrong event, unknown code and bad link.
  Records time and people arrived; the first check-in wins.
- Offline tolerance: save the guest list on the phone, check in without a
  connection, and send queued check-ins when back online. The first check-in
  time is kept if two phones check the same guest in. A warning explains the
  saved list; "End session" clears it, and it clears itself when the link expires.
- Check-in report: arrived versus expected by group, with a CSV export that
  escapes formula characters.

### Notes

- Migration 0022 adds the `door_link` and `checkin` tables.
- Camera scanning needs a browser with BarcodeDetector (Chrome on Android);
  typing a code and name search work everywhere.
- Arabic strings are unreviewed.

## [0.9.0] - 2026-12-09

"Reach your guests": send invitations and get answers.

### Added

- WhatsApp send queue: steps through unsent guests with a phone number, opens
  WhatsApp with the message, marks the guest sent on return (with undo), and
  skips guests without a number.
- Guest phone number (add form and CSV column) and email address.
- Per-event invitation message in English and Arabic with `{greeting}`,
  `{event}` and `{link}`, validated on the server, with a live preview.
- Client usage banners at 80% and 100% of a package limit, and a "request an
  upgrade" button that creates a request the operator sees (no email).
- Operator dashboard: upgrade requests, clients near a limit, subscriptions
  ending in 30 days, paid invoices per month.
- Email invitations and daily reminders, **off by default**. They need
  `EMAIL_FROM` plus a provider key for invitations, and `CRON_SECRET` for the
  reminder cron. Per-guest sent/failed status, a per-package daily limit
  (`max_emails_per_day`, default 50), batch rate limit, no tracking pixel.
- Vercel builds only run for `main` and `release/*` branches.

### Notes

- Migrations 0019 to 0021 add columns and tables; no data is removed.
- The package editor does not show `max_emails_per_day` yet.
- Arabic strings are unreviewed.

## [0.8.0] - 2026-12-09

"Better guest lists": groups, party sizes, a summary and your data.

### Added

- Guest groups: create, rename and delete groups; assign guests; filter and
  export by group.
- Per-guest party size limit, enforced when a guest answers.
- Event summary page: invited, opened, sent, yes/no and seats, by group.
- "Sent" status per guest, a "not sent" filter, and bulk copy of messages
  with mark-all-sent.
- CSV import preview with a downloadable sample file.
- Event time zone, a Google Calendar link that respects it, a downloadable
  `.ics` file on public and guest pages, and the zone shown next to the time.
- Delete an event with its guests, RSVPs and images after a confirm step;
  download all your data as JSON. Both write an audit entry (counts only).

### Notes

- Migrations 0017 and 0018 add columns and one table; no data is removed.
- Arabic strings are unreviewed machine-assisted translations.

## [0.7.0] - 2026-12-09

"Arabic and mobile": the signed-in app speaks Arabic and works on a phone.

### Added

- The whole signed-in app (login, signup, dashboard, guests, event editor,
  admin) is translated to Arabic with right-to-left layout. A language
  switcher sits in the header and on the auth pages; the choice is kept in a
  cookie and on the user's profile. Numbers use Western digits in both
  languages. Dates, numbers and plurals use one format helper.
- Server actions return error codes; messages (including admin audit log
  entries) are rendered in the viewer's language.
- Phone navigation: bottom tabs for clients, a drawer with focus trap and
  Escape for the admin menu.
- Guest rows keep the main actions visible and move the rest into a "More"
  menu, so there is no horizontal scroll.
- Editor: full-screen preview sheet on phones, save status in words, publish
  errors shown to the user.
- Loading skeletons and error boundaries for the signed-in areas.

### Changed

- Dependabot now opens at most 3 pull requests per ecosystem.
- Dependency updates: drizzle-orm 0.45, actions/checkout 7, setup-node 7,
  pnpm/action-setup 6, gitleaks-action 3.
- Package version corrected (it was still 0.5.2).

### Notes

- Arabic strings were written by the builder and are not reviewed by a native
  reviewer.

## [0.5.2] - 2026-12-09

### Added

- Arabic README (`README.ar.md`) with a language switch link at the top of
  both READMEs, matching the owner's other projects. No app behavior
  change.

## [0.6.0] - 2026-12-09

"Safe to sell": safer onboarding and a tighter perimeter.

### Added

- Invite links for new clients: single use, 7 days, stored hashed. Admin
  gets copy and WhatsApp buttons; email is sent only when configured. EN and
  AR invite screen (Arabic text needs a native-speaker review).
- Temporary-password fallback that forces a change at first login.
- Security headers on all routes, no-store and no-referrer on guest pages,
  CSP in report-only mode.
- Rate limits on signup, uploads and invite acceptance; blocking of repeated
  failed guest-code lookups.
- Dependabot, CodeQL, gitleaks, weekly dependency audit; docs/security.md.

### Changed

- Rate limiter uses weighted two-window counting and fails closed on
  sensitive routes.
- Password reset and disabling a client sign them out everywhere; disabled
  accounts cannot sign in.
- CSV export escapes formula-trigger cells.

## [0.5.1] - 2026-12-09

### Changed

- README: CI, release and license badges and a Tests section, matching the
  owner's other projects. No app behavior change.

## [0.5.0] - 2026-12-09

"Works in your hand": admins create events directly, every page fits a
phone, and the version is always visible.

### Added

- A footer on every page with the app version (read from `package.json`)
  and a GitHub link (#62).
- Admin accounts with no package of their own create, edit and publish
  events and add guests with no package limits (#60).

### Changed

- The admin area has a visible "My events" nav item on every screen size
  (it was a "Client view" link hidden on phones), and the events dashboard
  links back to Admin (#60).
- Mobile layout fixes: the event editor header and preview no longer
  overflow, the landing page no longer scrolls sideways, admin client rows
  wrap long emails and package names (#61).

## [0.4.1] - 2026-12-09

"Every door works": login and guest links follow the domain the visitor
actually opened, instead of the single domain `APP_URL` named.

### Fixed

- Login failed with 403 "Invalid origin" on every domain of the Vercel
  project except the one `APP_URL` pointed at (e.g. the
  `bawwab-alpha.vercel.app` alias rejected logins that worked on
  `bawwab-ahmad-thabets-projects.vercel.app`). Auth now resolves its base
  URL and trusted origins from the request host, checked against an
  allow-list: the project's `*.vercel.app` domains, operator-configured
  hosts (`APP_URL`, Vercel's own env), loopback in dev, and verified
  custom domains from the database.
- Guest links and the guest CSV export now build absolute URLs from the
  request host, falling back to `APP_URL` when set.

### Changed

- `APP_URL` is optional. It remains as an operator override and the
  fallback for non-Vercel deploys.

## [0.4.0] - 2026-12-09

"Look the part": a real public landing page and a full UI/UX overhaul on
a new brand design system, all bilingual with complete RTL.

### Added

- **Brand design system** (#50): Tailwind brand/sand/gold tokens, a serif
  display font, shared UI primitives (buttons, inputs, cards, badges, the
  gate brand mark) and a branded sticky app header for the signed-in
  areas. Logical CSS only, RTL-safe.
- **Public landing page** (#51): hero with an invitation mock, features,
  how-it-works, template showcase from the registry, CTA band and
  footer. Bilingual EN/AR (`?lang=` or Accept-Language) with full RTL;
  the call to action follows the signup setting. Custom-domain routing
  unchanged.
- **Restyled auth pages** (#52): /login, /signup and /setup in a branded
  centered card with links back to the landing page.
- **Restyled client area** (#53): dashboard with usage summary and event
  cards, event editor, guests page, RSVP form and 404 on the new system.
- **Restyled admin area** (#54): every /admin page on the new system;
  the admin home's inline nav moved into the app header.

### Fixed

- Invitation "Add to calendar" / "Open in Maps" links used emoji that
  rendered as empty boxes on some devices; they are inline SVGs now.
- Published invitations whose template has a select (dropdown) field
  (e.g. birthday-fun) rendered "not available": content validation
  called `.max()` on the enum schema. Regression tests added.

## [0.3.0] - 2026-12-09

"Sell itself": clients can sign up for a trial on their own, the admin
tracks manual payments with printable invoices, five invitation templates
ship out of the box, invitations link to calendars and maps, event pages
show a daily opens chart, and custom domains are supported (optional,
off by default).

### Added

- **Self-signup with free trials** (alpha.1): a public `/signup` page the
  admin gates from Settings (enable/disable, trial package, daily signup
  cap). Trial subscriptions expire with the package duration and fall back
  to grace. Email verification uses the email adapter when configured.
- **Manual payments and invoices** (alpha.2): the admin issues invoices
  per client from the Clients page; marking one paid records the transfer
  method/reference and moves the client to the invoiced package for the
  package's duration (upgrade/downgrade). Printable invoice view. No
  payment provider integration yet, per the plan.
- **Three new templates** (alpha.3): graduation-party,
  engagement-elegance and corporate-event, each with full EN + AR
  manifests and logical CSS. The seeded Free package offers all five
  shipped templates.
- **Calendar-add and map links** (alpha.4): "Add to calendar" (Google
  Calendar URL, timed or all-day) and "Open in Maps" links on both
  invitation pages, driven by the template's date/time/location fields
  and localized EN/AR.
- **Daily opens chart** (alpha.5): an `event_open_daily` aggregate table
  (event, day, count) written by open tracking and a CSS bar chart of the
  last 30 days on the event page. Aggregate only: no per-visitor data,
  cookies or IPs.
- **Custom domains** (alpha.6, optional): a `custom_domain` table maps a
  verified host to an event or client (client domains show their latest
  published event); verified hosts render the invitation in place. The
  Vercel domains API sits behind config and is off by default; the
  operator's token is an env var, never in the repo.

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
