# Email (optional, off by default)

Bawwab sends email only when the operator configures it. Without config the
app behaves exactly as if the feature did not exist: admin-initiated
password resets keep working the manual way (the admin reads the new
temporary password to the client through any channel).

## What uses email

- **Admin-initiated password reset** (Admin → Clients → Reset password):
  when email is configured, the new temporary password is emailed to the
  client. If the send fails, the reset still stands and the admin sees
  "Password reset, but the email failed to send."

## Configuration

Two providers, chosen by which variable is set. `EMAIL_FROM` is always
required; without it email stays off.

| Variable         | Purpose                                    |
| ---------------- | ------------------------------------------ |
| `EMAIL_FROM`     | Sender, e.g. `Bawwab <noreply@yourdomain>` |
| `RESEND_API_KEY` | Enables the Resend provider                |
| `SMTP_URL`       | Enables SMTP, e.g. `smtps://user:pass@host:465` |

If both providers are set, Resend wins.

### Resend

1. Create an API key at resend.com (free tier covers this volume).
2. Verify the sending domain, or use their test domain while trying it out.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` in the Vercel project env.

### SMTP

Any SMTP provider works (transactional providers, a mailbox provider, or a
self-hosted relay). Put the full connection string in `SMTP_URL`, including
credentials: `smtps://user:password@smtp.provider.example:465`.

## Notes

- Credentials are operator config. Keep them in Vercel env vars, never in
  the repo.
- Email content is transactional only (no tracking pixels, no open
  counters), in line with the privacy rules.
- The adapter is covered by unit tests behind a fake transport; no live
  provider is needed in CI.
