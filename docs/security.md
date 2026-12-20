# Security notes

What Bawwab does today, and what operators should know.

## Sign-in and sessions

- New clients get a single-use invite link (valid 7 days, stored only as a
  SHA-256 hash). The admin copies it, sends it by WhatsApp, or the app
  emails it when email is set up. A new link voids the older one.
- A temporary password (fallback) forces a change at first login.
- Resetting a password or disabling an account signs that user out
  everywhere. A disabled account cannot start a session.
- Session cookies are HttpOnly, SameSite=Lax, and Secure in production.
- Disabling a client and deleting an admin-owned event require fresh
  confirmation for that action. Admins can use their password or, when
  enrolled, an authenticator code or an unused recovery code.

## Guest links

- Personal link codes are 128 bits of CSPRNG output.
- Unknown, revoked and unpublished codes all return the same 404. A source
  with more than 30 failed lookups in a minute is blocked for a while.
- Guest pages send `Referrer-Policy: no-referrer` and
  `Cache-Control: private, no-store`.
- Request-path logs on a host or proxy may include guest codes. See
  [guest-link codes in host logs](../SECURITY.md#guest-link-codes-in-host-logs)
  for controls and current provider references.

## Rate limits

A weighted two-window counter in Postgres. Login, signup, RSVP writes,
uploads and invite use **fail closed** (blocked if the limiter's database
is down). Read-only public pages **fail open** and log the error.
Client IPs come from the platform header and are hashed, never stored raw.

## Headers

HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy` and
`Permissions-Policy` are on every route. The Content-Security-Policy is
**enforced** (since v0.12.0): `default-src 'self'`, no objects, no framing
(except the editor's same-origin preview), forms post to self only. The e2e
test fails on any CSP violation in the browser console. Next.js needs inline
scripts for hydration, so the script and style rules still allow
`'unsafe-inline'`; a nonce-based policy would remove that and is a possible
later hardening. If you add a third-party script, image host or API call,
extend the policy in `next.config.ts` and say why.

## Exports

CSV cells that start with `=`, `+`, `-`, `@`, tab or carriage return get
a leading quote so spreadsheets do not run them as formulas.

## Automated checks

Dependabot (weekly), CodeQL, gitleaks, and a weekly `pnpm audit`.

See [SECURITY.md](../SECURITY.md) to report a problem.
