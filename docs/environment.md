# Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | Neon pooled connection string used by the app. |
| `DATABASE_URL_UNPOOLED` | for migrations | Direct connection string used by `drizzle-kit migrate`. |
| `AUTH_SECRET` | yes | Long random string that protects sessions. Changing it signs everyone out. |
| `APP_URL` | recommended | Canonical public URL. Used for links in emails, the sitemap and as a fallback host. Vercel hosts are detected without it. |
| `SETUP_TOKEN` | first run | One-time token for `/setup`. Delete it after the first admin exists. |
| `BLOB_READ_WRITE_TOKEN` | optional | Vercel Blob token for image and receipt uploads. Without it, uploads are off and image URLs still work. |
| `CRON_SECRET` | optional | Enables `/api/cron/reminders` (daily RSVP reminders). Without it the route returns 404. |
| `EMAIL_FROM` | optional | Sender address. Email stays off unless this and one of the next two are set. |
| `RESEND_API_KEY` | optional | Send email through Resend. |
| `SMTP_URL` | optional | Send email through SMTP instead. |
| `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | optional | Lets the admin add and verify custom domains through the Vercel API. Without them, custom domains are off. |
| `SMOKE_BASE_URL` | CI only | Base URL for the post-deploy smoke script. |

Features that need an outside account (email, uploads, custom domains) are off until their variables are set. Never commit values. Use dummy values for local work (see `.env.example`).
