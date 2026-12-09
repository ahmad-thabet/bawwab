# Bawwab

**English** | [العربية](README.ar.md)

[![CI](https://github.com/ahmad-thabet/bawwab/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmad-thabet/bawwab/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ahmad-thabet/bawwab)](https://github.com/ahmad-thabet/bawwab/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Bawwab (بوّاب, "the doorman") is an open-source, self-hostable digital
invitation system. Clients build invitations (weddings, birthdays,
graduations, events) from templates and share them as a public link or
per-guest personal links. Deploy it once and sell it to customers as a
service through packages with limits.

## Features

- **Templates with live preview** — code-based templates with validated,
  localized content fields.
- **Public and personal links** — a generic link per event
  (`/i/{slug}`) plus a personal link per guest (`/g/{code}`) with a
  personal greeting. Revoke or regenerate any link.
- **Open tracking** — see who opened their invitation. Preview bots
  (WhatsApp, Telegram, Facebook, Slack, ...) never count, and nothing is
  tracked beyond open counters: no cookies, no IP addresses, no
  fingerprinting.
- **English and Arabic** with full RTL, one codebase via logical CSS.
- **Packages and limits** — sell tiers with event/guest limits, template
  allow-lists and feature flags, all enforced server-side. Expired
  subscriptions keep links working (grace) but block new content.
- **Admin area** — onboard clients, reset passwords, manage packages and
  templates, site settings, usage overview, and an audit log.
- **Privacy by design** — guest names never appear in URLs or metadata;
  public pages are `noindex` with no third-party scripts or fonts.

## Quickstart (local)

You need Node, pnpm and any Postgres database.

```bash
pnpm install
cp .env.example .env   # set DATABASE_URL, AUTH_SECRET, SETUP_TOKEN
pnpm db:migrate
pnpm dev
```

Then:

```bash
pnpm db:seed       # optional demo data (prints demo logins + a live invite link)
```

Or create your admin at `/setup` with your `SETUP_TOKEN` (the page locks
permanently afterwards), or via `pnpm create-admin`.

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/ahmad-thabet/bawwab)

The full guide — Neon setup, environment variables, migrations, first
admin, and the one Vercel setting you must flip (Deployment Protection
off, because guest links are public) — is in
[docs/deploy.md](docs/deploy.md).

## Docs

- [Deployment guide](docs/deploy.md)
- [Email (optional, off by default)](docs/email.md)
- [Backup and restore](docs/backup.md)
- [Security notes](docs/security.md)
- [Templates: how they work, how to add one](docs/templates.md)
- [i18n and RTL](docs/i18n.md)
- [Architecture](docs/architecture.md)
- [Build plan](docs/plan.md)
- [Changelog](CHANGELOG.md)

## Tests

```bash
pnpm typecheck
pnpm lint
pnpm test               # unit tests
pnpm test:integration   # needs a Postgres DATABASE_URL
pnpm test:e2e           # Playwright
```

CI runs these on every pull request and every push to `main`
([ci.yml](.github/workflows/ci.yml)). Releases are listed on the
[Releases page](https://github.com/ahmad-thabet/bawwab/releases) and in
the [changelog](CHANGELOG.md).

## Stack

Next.js (App Router) + TypeScript, Postgres (Neon in production) via
Drizzle ORM, Better Auth with argon2id, Tailwind CSS, Zod, Vitest, pnpm.

## Reseller notes

MIT permits commercial hosting and resale. Operators are the data
controller for guest data and need their own privacy policy and terms of
service. Template fonts and images use licenses that allow
redistribution and commercial use (OFL fonts, original or properly
licensed images). The name "Bawwab" is not a trademark grant; forks
should rebrand.

## Security

Invite links for new clients, session revocation, rate limiting that fails
closed on sensitive routes, security headers, and automated scans (CodeQL,
gitleaks, Dependabot). Details and how to report a problem:
[docs/security.md](docs/security.md) and [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Good starting points are labeled
`good first issue`.

## License

[MIT](LICENSE)
