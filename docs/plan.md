# Bawwab: Open-Source Invite System, Build Plan

*Handoff document for an AI builder agent. Status: plan approved for review. Build in the milestone order in section 13. Do not add features outside the MVP scope in section 3.*

## Instructions to the builder agent

- Follow the stack, data model, and milestones below. If something is ambiguous, pick the recommended answer in section 2 and note it in the README.
- Build one milestone at a time. Each must meet its acceptance criteria before you start the next.
- Prefer simple choices over clever ones. Keep the code easy for other developers to read, fork, and extend.
- Use logical CSS properties (`ms-*`, `ps-*`, `text-start`) everywhere so RTL works from day one.
- Never put guest data in URLs. Never skip server-side authorization or limit checks.
- Final deliverable is a public-ready repo named `bawwab`, MIT licensed, deployable to Vercel with Neon by following the docs alone.

## 1. Product summary

An open-source, self-hostable web app where clients build digital invitations (weddings, birthdays, graduations, events) from templates and share them as a public link or per-guest personal links. Anyone can deploy it and sell it to customers as a service through packages with limits.

**Roles**

- **Operator/Admin**: deployed the system. Manages clients, packages, templates, settings, usage.
- **Client**: a customer. Creates events and guests within their package limits.
- **Guest**: opens a link. No account.

**Core flow**: pick a template, edit fields in the browser with live preview, generate invites, share a generic link or personal links.

## 2. Assumptions and recommended answers

| Question | Recommended answer |
| --- | --- |
| Single operator per deployment? | Yes. Multi-operator SaaS is out of scope. |
| How do clients sign up? | Admin-created only in the MVP. Self-signup later. |
| Image storage? | Vercel Blob with small size cap. Fallback: image URL only. |
| Email required? | Optional in MVP. Admin can reset passwords manually. |
| RSVP? | Later. Data model leaves room. |
| Languages? | English and Arabic shipped, easy to add more. |
| Template format? | Code-based (React component plus manifest). |

## 3. Scope

**MVP (strict)**

- Auth and roles (admin, client)
- One or two polished templates
- Editor with live phone-sized preview
- Generic link
- Guests: add one, paste list, CSV import
- Personal links with open tracking
- Manual packages and server-enforced limits
- Basic admin area
- i18n with RTL (en, ar)

**Later**

- RSVP
- Payment providers (Stripe, Paddle, Lemon Squeezy, local gateways)
- Self-signup
- Custom domains
- Email/WhatsApp sending
- Template marketplace or visual template builder
- Analytics charts

## 4. Key features per area

**Admin**

- Create and list clients, reset passwords, disable accounts
- Package CRUD and assignment to clients
- Enable or disable templates
- Usage overview (clients, events, guests, opens)
- Site settings: name, logo, default language

**Client**

- Event CRUD
- Template picker and editor with live preview
- Guest management (add, edit, delete, import, revoke link, regenerate link)
- Copy and export links
- Opened vs not-opened view
- Package usage meter

**Public pages**

- `/i/{slug}`: generic invitation
- `/g/{code}`: personal invitation with greeting
- Mobile-first, RTL-aware, `noindex`, no third-party scripts or fonts

## 5. Template system design

A template is a folder:

```
templates/wedding-classic/
  manifest.ts      # fields, labels, defaults, constraints
  Template.tsx     # renders the invitation
  preview.jpg
  assets/
```

**Manifest**

- `key`, `name` (localized), `category`, `supportsRtl: true`
- `fields[]`: `id`, `type`, localized `label`, `default`, `required`, constraints (max length, min/max, allowed values)
- Field types: `text`, `longtext`, `date`, `time`, `location`, `image`, `color`, `select`

**How it works**

- A Zod schema is generated from the manifest. Event content is stored as validated JSON and re-validated on every save and on public render.
- The editor renders a form from the manifest. No per-template editor code.
- The preview renders the same `Template.tsx` with the current form state inside an iframe sized as a phone frame. Public pages render the same component, so preview equals what guests see.
- Reserved prop: `guestName?: string`. Every template must render a greeting when it is present (for example "Hello Mr. Frank, you are invited to the wedding") and a neutral heading when it is absent.
- Adding a template: copy a folder, edit the manifest and component, register it in `templates/index.ts`. Document this in `docs/templates.md`.
- Templates are trusted developer-added code, not user-uploaded. This avoids XSS and sandboxing issues.

## 6. Invite and personal link design

**Generic link**: `/i/{slug}`, short random slug (about 8 to 10 URL-safe chars), unique per event.

**Personal link**: `/g/{code}`

- Code: 16 random bytes from a CSPRNG, base64url (about 22 chars, 128 bits).
- Nothing about the guest or event appears in the URL.
- Store the code directly (high entropy, indexed unique) or store a hash if you want defense against DB leaks. Recommended for MVP: store the code, since operators must be able to re-copy links.

**Resolution**

1. Look up code, join guest and event.
2. Validate event is published and guest not revoked.
3. Render template with `guestName` and event content.

**Invalid, revoked, or unpublished**: identical generic "This invitation is not available" page with HTTP 404, so codes cannot be probed.

**Revoke and regenerate**: revoke sets `revoked_at`. Regenerate issues a new code and invalidates the old one.

**Open tracking**

- Server-side on page load. Update `first_opened_at`, `last_opened_at`, `open_count`.
- Skip known link-preview bots (WhatsApp, Telegram, facebookexternalhit, Slackbot, Twitterbot, Googlebot, etc.) by user agent.
- No cookies, no fingerprinting, no IP storage.

**Headers and protection**

- `Referrer-Policy: no-referrer`
- `X-Robots-Tag: noindex, nofollow`
- Rate limit `/g/*` and `/i/*` per IP
- Add Open Graph tags that do not reveal the guest name

**RSVP (later)**: yes/no/count per guest, using the same code.

## 7. Packages and selling

**Package model**

- `name`, `description`, `price_note` (free text for MVP), `duration_days` (nullable)
- Limits: `max_events`, `max_guests_per_event`, `max_total_guests`
- Flags: `personal_links`, `csv_import`, `allowed_templates` (list or all)

**Subscription**: client, package, status (`active`, `expired`, `cancelled`), start and end dates.

**Enforcement**

- One server-side function, `assertWithinLimit(userId, action, delta)`, called by every create, import, and publish action in the service layer.
- The UI shows usage meters but is never the only check.
- Expired subscription: existing public links keep working for a grace period (configurable), but creating new content is blocked.

**Charging**

- MVP: manual. Operator takes payment offline and assigns the package in admin.
- Later: `PaymentProvider` interface with Stripe, Paddle, Lemon Squeezy, or regional gateways. Webhooks update subscriptions.

**Reseller and licensing notes (put in README)**

- MIT permits commercial hosting and resale.
- Operators are the data controller for guest data. They need their own privacy policy and terms of service.
- Template fonts and images must have licenses that allow redistribution and commercial use. Use only OFL fonts and original or properly licensed images.
- The name "Bawwab" is not a trademark grant. Forks should rebrand.

## 8. Architecture and tech stack

| Layer | Choice | Reason |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | Best Vercel support. One codebase for admin, client, public. |
| Database | Neon Postgres via `@neondatabase/serverless` | Serverless, free tier, pooled connections. |
| ORM/migrations | Drizzle ORM + drizzle-kit | SQL-like, light, plain-file migrations. |
| Auth | Better Auth (Auth.js acceptable) | Email and password, DB sessions, role field. |
| UI | Tailwind + shadcn/ui | Logical properties for RTL. |
| i18n | next-intl | Locale routing, RTL direction. |
| Validation | Zod | Shared by forms, server actions, manifests. |
| Tests | Vitest (unit), Playwright (e2e) | Standard. |
| Package manager | pnpm | Fast, simple. |

**Data flow**: server components and server actions, then a service layer (authorization and limit checks), then Drizzle, then Neon.

**Auth approach**

- Admin and client share one login with a `role` field.
- Route groups guard `(admin)` and `(client)`. Authorization is also checked inside every service function, not only in middleware.
- Public pages need no auth.
- Every client query is scoped by `owner_id`.

## 9. Data model

| Entity | Key fields |
| --- | --- |
| `user` | id, email, name, password hash, role (`admin` or `client`), locale, disabled, created\_at |
| `package` | id, name, description, price\_note, max\_events, max\_guests\_per\_event, max\_total\_guests, personal\_links, csv\_import, allowed\_templates, duration\_days, active |
| `subscription` | id, user\_id, package\_id, status, starts\_at, ends\_at |
| `template_setting` | template\_key (pk), enabled |
| `event` | id, owner\_id, template\_key, title, content (JSON), locale, slug (unique), status (`draft` or `published`), created\_at, updated\_at |
| `guest` | id, event\_id, name, group, notes, code (unique), revoked\_at, first\_opened\_at, last\_opened\_at, open\_count, created\_at |
| `site_setting` | key, value |
| `audit_log` | id, actor\_id, action, target, meta, created\_at |
| Later: `rsvp`, `payment` |  |

**Relationships**: user 1–N event, event 1–N guest, user 1–N subscription, subscription N–1 package.

**Indexes**: `guest.code` unique, `event.slug` unique, `guest(event_id)`, `event(owner_id)`.

## 10. Deployment guide outline

1. Fork or clone the repo. Create a Neon project.
2. Import the repo into Vercel.
3. Set environment variables:
   - `DATABASE_URL`: Neon pooled connection string
   - `DATABASE_URL_UNPOOLED`: direct connection, used for migrations
   - `AUTH_SECRET`: long random string
   - `APP_URL`: optional fixed public URL (v0.4.1+ derives the base URL from the request host)
   - `SETUP_TOKEN`: one-time token for first-admin setup
   - Optional: `BLOB_READ_WRITE_TOKEN`, SMTP settings
4. **Migrations**: run `drizzle-kit migrate` in the Vercel build command, or in a GitHub Action. Document both.
5. **First admin**: visit `/setup`, enter `SETUP_TOKEN`, create the admin. The page locks permanently once an admin exists. Backup path: `pnpm create-admin`.
6. README includes a "Deploy to Vercel" button and a Neon integration note.
7. Document free-tier limits and how to upgrade.

## 11. Security and privacy review

- High-entropy codes. No guest data in URLs. Uniform error responses.
- Rate limiting on login, setup, and `/g/*`.
- Per-owner authorization on every query. Test cross-client access explicitly.
- Password hashing with Argon2 or bcrypt. Framework CSRF protection. Secure, httpOnly, sameSite cookies.
- CSV import: max file size, max rows, sanitize cells (strip leading `=`, `+`, `-`, `@` on export to prevent spreadsheet formula injection), UTF-8 and Arabic names handled correctly.
- Image upload: type allowlist, size cap, no SVG uploads unless sanitized.
- Content Security Policy on public pages. No third-party scripts, analytics, or fonts.
- Guest names are personal data: store the minimum, provide delete-guest and delete-event with full removal, document retention.
- Abuse: admin-created clients only in the MVP, a report link on public pages, and an operator contact setting.
- Do not log guest names or codes in server logs.
- `SECURITY.md` with a private reporting process.

## 12. Repo structure, docs, and contribution setup

**Repo name**: `bawwab`. **License**: MIT. It is the most permissive and familiar, lowest barrier for forks and resellers. Apache-2.0 is the alternative if an explicit patent grant is wanted. Avoid AGPL because it discourages resellers.

```
bawwab/
  src/
    app/
      (admin)/
      (client)/
      (public)/
      setup/
    server/
      db/            # Drizzle schema and client
      services/      # events, guests, packages, auth guards
      limits.ts      # assertWithinLimit
    templates/
      index.ts
      wedding-classic/
      birthday-fun/
    i18n/messages/   # en.json, ar.json
    components/
  drizzle/           # migrations
  scripts/           # create-admin, seed
  docs/              # deploy.md, templates.md, i18n.md, architecture.md
  tests/
  .github/           # CI, issue templates, PR template
  LICENSE
  README.md
  CONTRIBUTING.md
  SECURITY.md
  CODE_OF_CONDUCT.md
```

**README outline**: what it is, screenshots, features, Deploy to Vercel button, quickstart (clone, env, migrate, first admin), local development, adding a template, adding a language, packages and selling, license and reseller notes, contributing, roadmap.

**Contribution setup**: lint and typecheck and tests in CI on every PR, `.env.example`, seed script with demo data, conventional commits, "good first issue" labels.

## 13. Milestones

Each milestone is small, testable, and has acceptance criteria.

1. **Scaffold**: repo, license, CI, lint, Drizzle connected to Neon, `.env.example`. *Done when the app deploys on Vercel and reads from the database.*
2. **Auth and roles**: first-admin setup page, login, logout, route guards. *Done when a client cannot open `/admin` and `/setup` locks after the first admin.*
3. **Template system**: manifest format, Zod generation, registry, one template. *Done when invalid content is rejected and the template renders with and without `guestName`.*
4. **Editor and preview**: form from manifest, phone-frame live preview, save as draft. *Done when edits appear live in the preview and persist after reload.*
5. **Generic link**: publish, `/i/{slug}`. *Done when the page works on a phone viewport in English and in Arabic RTL, and drafts return 404.*
6. **Guests and personal links**: add one, paste list, CSV import, copy and export links, revoke, regenerate. *Done when a 500-row CSV with Arabic names imports correctly and an invalid or revoked code shows the generic not-available page.*
7. **Open tracking**: server-side tracking with bot filtering. *Done when the client sees opened and not-opened per guest and preview bots are not counted.*
8. **Packages and limits**: package CRUD, assignment, `assertWithinLimit`, usage meters. *Done when exceeding any limit is blocked server-side even when the UI is bypassed.*
9. **Admin area**: clients, packages, template toggles, usage overview, site settings. *Done when an admin can onboard a client end to end.*
10. **i18n/RTL polish and docs**: complete en and ar, finish docs. *Done when a fresh fork deploys by following the docs alone.*
11. **v0.1 release**: tag, changelog, announce.

## 14. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Free-tier limits (Neon cold starts, Vercel bandwidth) | Server-render light pages, cache public pages, document limits. |
| Abuse (spam or phishing invites) | Admin-created clients in MVP, report link, rate limits. |
| RTL bugs | Logical CSS from day one, test every template in both directions. |
| Scope creep | Hold the MVP line in section 3. |
| Template quality is the selling point | Ship two polished templates, not ten rough ones. |
| Migration mistakes on deploy | Test migrations in CI against a fresh database, document rollback. |
| Link previews inflating open counts | Bot user-agent filtering, document its limits. |

## Decision made

**Template format: code-based** (React components with a manifest) for the MVP. It is the simplest, safest, and best-looking, and developers can add templates easily. The tradeoff: non-developers cannot create templates until a visual builder exists in a later version.
