# Upgrade guide

Upgrades are normal deploys: the build runs `drizzle-kit migrate` before `next build`, so migrations apply by themselves. Before a big upgrade, make a Neon branch or a `pg_dump` (see [backup](backup.md)). Migrations only add; none are destructive.

## From v0.5.0 to v0.12.0

| Version | What changes for operators |
| --- | --- |
| 0.6.0 | Security hardening; see the changelog entry for the full list. |
| 0.7.0 | The signed-in app is in Arabic and English (cookie `bw_locale`). No new setup. |
| 0.8.0 | Guest groups, party sizes, event summary, time zones, data export and delete. Migrations 0017 and 0018. |
| 0.9.0 | WhatsApp send queue, usage banners, upgrade requests. Email invitations and daily reminders are off unless `EMAIL_FROM` plus a provider key (and `CRON_SECRET` for reminders) are set. Migrations 0019 to 0021. |
| 0.10.0 | Door mode and QR codes for check-in. Door links are per event and revocable. |
| 0.11.0 | Manual payments, invoice references (backfilled by migration 0023), new templates, SEO files, app dark mode. Add your payment methods under Admin > Payments. |
| 0.12.0 | The Content-Security-Policy is enforced. If you added a third-party script or image host, extend the policy in `next.config.ts`. See [security](security.md). |

Details for each release are in the [changelog](../CHANGELOG.md).

## Hosting terms

Where you host Bawwab, and whether you may charge clients for it, depends on your hosting provider's current terms (for example, Vercel's Hobby plan is for non-commercial use). Check them before you sell. See [deploy](deploy.md).
