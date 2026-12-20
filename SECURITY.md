# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Email the
maintainer (see the GitHub profile for the repository owner) with a
description and reproduction steps. You will get an acknowledgement
within a few days and a fix or a plan before any public disclosure.

## Scope notes for operators

- Operators are the data controller for guest data. Run your own
  privacy policy and terms (see "Reseller notes" in the README).
- Open tracking intentionally stores no IP addresses, user agents or
  cookies. Please keep it that way in forks.
- `SETUP_TOKEN` gates first-admin creation; `/setup` locks permanently
  once an admin exists.

## Guest-link codes in host logs

A personal invitation URL contains a guest code. Treat it like a password
while the link is active. Bawwab does not intentionally write these codes to
application logs. A reverse proxy, host or log drain can still record the
request path, which can include a code, for personal links and their related
requests.

On Vercel, **Request Path** can include the full path, unlike **Route**, which
shows a route pattern. The [Vercel Runtime Logs guide](https://vercel.com/docs/logs/runtime)
lists current retention by plan. At the time of writing, it lists one hour on
Hobby, one day on Pro, three days on Enterprise, and fourteen days with
Observability Plus. Check your team's plan and settings rather than assuming
these limits apply to a log drain or another host.

Limit log access. If you run a reverse proxy or log drain, redact personal
invitation paths before export, use the shortest useful retention, and delete
stored copies and exports using your logging system's own controls. If your
host does not offer per-request deletion, follow its retention policy and
revoke any link whose code may have been shared. Never paste an unredacted link
into a support ticket or a screenshot.
