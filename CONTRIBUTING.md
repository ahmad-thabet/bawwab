# Contributing

Thanks for helping build Bawwab. This file covers the workflow; the
architecture overview lives in [docs/architecture.md](docs/architecture.md).

## Setup

```bash
pnpm install
cp .env.example .env   # fill in DATABASE_URL and AUTH_SECRET
pnpm db:migrate
pnpm dev
```

You need a Postgres database for development and for the integration
tests. Any local Postgres works; the tests create their own per-worker
databases.

## Checks

Run these before opening a PR — CI runs all of them:

```bash
pnpm typecheck
pnpm lint
pnpm test               # unit tests
pnpm test:integration   # needs DATABASE_URL
```

## Rules that keep the codebase fork-friendly

- **Simple over clever.** Code should be easy to read, fork and extend.
- **Logical CSS only** (`ms-*`, `ps-*`, `text-start`) so RTL works.
  See [docs/i18n.md](docs/i18n.md).
- **Never put guest data in URLs**, metadata, or logs. Public pages are
  `noindex` and carry no third-party scripts or fonts.
- **Server-side authorization and limit checks** live in the service
  layer. If you add a create/import/publish path, it must call
  `assertWithinLimit` and scope every query by owner.
- **Conventional commits** (`feat:`, `fix:`, `test:`, `docs:`, ...).
- New behavior ships with tests. Integration tests must not share
  state — use a fresh user per test file and the helpers in
  `tests/integration/helpers.ts`.

## Good first issues

Look for the `good first issue` label. Small templates, translations and
docs fixes are all great starting points.

## Branch and tag protection

`main` is protected: changes land through pull requests (squash merge),
and force-pushes and deletions are blocked. `v*` release tags cannot be
moved or deleted. Only the repository owner can bypass these rules.
