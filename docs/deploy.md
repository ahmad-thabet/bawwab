# Deploying Bawwab

Bawwab deploys to Vercel with a Neon Postgres database in about ten
minutes. Everything below uses free tiers.

## 1. Fork or clone

Fork the repository on GitHub (or push a clone to your own repo). Keep
the fork public if you want free GitHub Actions CI.

## 2. Create the database

Create a Neon project at [neon.tech](https://neon.tech). The easiest
path is the **Neon integration on Vercel** (step 3 does both at once),
which also sets the environment variables for you. If you create the
project by hand, copy the pooled connection string.

## 3. Import into Vercel

1. In Vercel, **Add New > Project** and import your fork.
2. Vercel detects Next.js automatically. The repo's `vercel.json` sets
   the build command, which installs dependencies, builds the app, and
   runs database migrations on every deploy.
3. If you did not use the Neon integration, add the Neon integration
   from the Vercel Marketplace, or set `DATABASE_URL` manually.

## 4. Environment variables

| Variable | Required | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon pooled connection string. Set automatically by the Neon integration. |
| `AUTH_SECRET` | yes | Long random string (32+ characters) that signs sessions. Generate one with `openssl rand -base64 32`. |
| `APP_URL` | no | Optional fixed public URL, e.g. `https://invites.example.com`. Since v0.4.1 the app derives its base URL and trusted login origins from the request host, so login and guest links work on every domain of the Vercel project (and on verified custom domains) with no configuration. Set this only to pin one canonical domain, or as the fallback on a non-Vercel deploy. |
| `SETUP_TOKEN` | yes | One-time token that gates the first-admin page. Any long random string. |
| `BLOB_READ_WRITE_TOKEN` | no | Vercel Blob token. Enables image uploads; without it the uploads package flag stays inert and uploads report "storage is not configured". Create a Blob store in the Vercel dashboard and connect it to the project to set this automatically. |
| `EMAIL_FROM`, `RESEND_API_KEY` or `SMTP_URL` | no | Optional email adapter (password reset). See [email.md](email.md). |

Redeploy after adding variables so the build picks them up.

## 5. Migrations

Migrations run automatically during the Vercel build
(`scripts/vercel-build.mjs` runs `next build` first, then `drizzle-kit migrate`, so a failed build never changes the database; migrations apply in one transaction).
The migration that creates the packages tables also seeds
a default **Free** package, so new clients work out of the box.

To run them by hand instead:

```bash
pnpm install
DATABASE_URL=... pnpm db:migrate
```

## 6. Create the first admin

1. Visit `https://your-deployment/setup`.
2. Enter your `SETUP_TOKEN` and the admin's name, email and password.
3. The page locks permanently once an admin exists.

Backup path if you cannot reach the page:

```bash
DATABASE_URL=... pnpm create-admin
```

## 7. Turn off Vercel Deployment Protection

Guest invitation links are public. If **Deployment Protection**
(Vercel Authentication) is enabled on the project, guests will hit a
login wall. Turn it off under **Settings > Deployment Protection** for
the production environment.

## 8. Verify

- `/` shows the landing page.
- `/api/health` returns `{"ok":true}`.
- Sign in at `/login`, open `/admin`, and create your first client.

## Notes

- Keep `SETUP_TOKEN` set even after setup; removing it is fine too,
  since `/setup` is already locked.
- The repo includes CI (`.github/workflows`) that runs typecheck, unit
  tests, and integration tests against a Postgres service on every PR.

## Hosting terms and selling

If you charge clients for Bawwab, you are the seller. Read your hosting
providers' current terms (for example, Vercel's Hobby plan is for
non-commercial use and Neon's free plan has its own limits) and pick plans
that allow what you do. You also decide how you sell, bill and support
clients. Bawwab does not check any of this for you.
