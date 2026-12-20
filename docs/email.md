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

1. Create an API key at Resend for a dedicated sending domain or subdomain.
2. Follow [Resend's domain verification guide](https://resend.com/docs/add-a-domain)
   and copy the DNS records from your domain dashboard. Wait until it says
   Verified before using that address as `EMAIL_FROM`.
3. For an intentional opt-in, set `RESEND_API_KEY` and `EMAIL_FROM` as private
   environment variables on the deployment that should send. Leave them unset
   on deployments that should not send.

### SMTP

Any SMTP provider works (transactional providers, a mailbox provider, or a
self-hosted relay). Put the full connection string in `SMTP_URL`, including
credentials: `smtps://user:password@smtp.provider.example:465`.

## Verify your sender before inviting guests

1. Verify SPF and DKIM using the records your actual provider gives you. SPF
   lists authorized senders; DKIM lets receivers check the message's signature.
   Reuse the existing SPF policy when the provider uses the same DNS name; do
   not publish multiple SPF TXT policies at one name.
2. Check that the visible From domain aligns with SPF or DKIM under your
   domain's DMARC policy. Work with the domain owner before changing an existing
   policy, since it may apply to other senders. See [Resend's DMARC guide](https://resend.com/docs/dashboard/domains/dmarc)
   for a monitoring-first example and report handling.
3. Use a separate test deployment with dummy guest data and a test inbox you
   control. Send a single test invitation after opting in, then inspect the inbox
   and the message's authentication results for SPF, DKIM and DMARC. If any
   check fails, fix the DNS or sender address before sending to guests. Do not
   enable reminders just to test delivery.

This guide does not turn on email, configure a domain, or send a message.

## Notes

- Credentials are operator config. Keep them in Vercel env vars, never in
  the repo.
- Email content is transactional only (no tracking pixels, no open
  counters), in line with the privacy rules.
- The adapter is covered by unit tests behind a fake transport; no live
  provider is needed in CI.
