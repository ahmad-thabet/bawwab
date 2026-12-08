# Architecture

## Stack

- **Next.js (App Router) + TypeScript** — server components and server
  actions; almost no client-side data fetching.
- **Postgres** via **Drizzle ORM** — Neon in production, any Postgres in
  development and CI. Migrations in `drizzle/`, generated with
  `drizzle-kit generate` and applied with `drizzle-kit migrate`
  (automatically in the Vercel build).
- **Better Auth** with argon2id password hashing — sessions, sign-in.
  Public signup is disabled; accounts are created by the operator
  (clients) or at `/setup` (first admin).
- **Tailwind CSS** with logical properties for RTL.
- **Vitest** — unit tests (`tests/unit`) and integration tests against a
  real Postgres (`tests/integration`, one isolated database per worker).

## Layout

```
src/
  app/
    (admin)/admin/        # operator area: clients, packages, templates, settings
    (auth)/               # /login, /setup
    (client)/             # dashboard, event editor, guests
    i/[slug]/             # public generic invitation
    g/[code]/             # public personal invitation
    api/                  # auth handler, health check
  server/
    db/                   # Drizzle schema and client
    services/             # events, guests, packages, publish, admin, setup
    open-tracking.ts      # open counting with bot filtering
    guards.ts             # requireUser / requireAdmin
  templates/              # code-based templates (component + manifest)
  i18n/                   # locales, RTL helper, message catalogs
tests/
docs/
scripts/                  # create-admin, seed, vercel-build
```

## Boundaries that matter

- **Service layer owns authorization and limits.** Every service
  function takes the owner's user id and scopes queries by it; packages
  are enforced by `assertWithinLimit(userId, action, delta)` and feature
  flags on every create/import/publish. The UI shows usage meters but is
  never the only check.
- **Guest privacy.** Public pages resolve a code or slug to content
  without exposing other guests. Metadata never includes guest names.
  Open tracking stores only three counters — no cookies, no IP
  addresses, no user agents — and filters preview bots.
- **Grace on expiry.** An expired subscription keeps existing public
  links working; only new content is blocked.

## Data model (drizzle/)

Auth tables (`user`, `account`, `session`, `verification`), `event`,
`guest` (with personal-link code and open counters), `package`,
`subscription`, `site_setting`, `template_setting`, `audit_log`.

## CI

Every pull request runs typecheck, lint, unit tests, and integration
tests against a Postgres service. Integration tests use per-worker
databases so files run in parallel safely.
