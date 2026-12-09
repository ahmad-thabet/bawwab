# Security review (v0.12.0)

An internal review of the checklist in the project plan (section 2), done by reading the code and tests. It is not an outside audit. Each item has a result:

- **Pass**: found in code or covered by a test (file named).
- **Gap**: not done. Each gap has a GitHub issue with a severity.
- **Not re-checked**: I did not re-verify it for 0.12.0; the earlier release notes say it was done. Treat as unverified.

Severity: C critical, H high, M medium, L low.

## 2.1 Public invitation and guest links

| # | Result | Evidence |
| --- | --- | --- |
| 1 Code entropy | Pass | `src/server/guest-code.ts`: 16 random bytes (128 bits) from `crypto.randomBytes`. |
| 2 Same 404 for bad codes | Pass (status), timing not measured | `tests/integration/code-lookup.test.ts` (unknown and malformed return the same result). |
| 3 Lookup rate limit | Pass | Same test file: a source is blocked after repeated failed lookups. |
| 4 No-referrer, noreferrer links | Pass | `next.config.ts` rule for `/i` and `/g`; `rel="noreferrer"` in `src/components/event-links.tsx`. |
| 5 No-store on `/g` | Pass | `next.config.ts`; checked in `tests/e2e/invite.spec.ts`. |
| 6 Guest name not in metadata | Pass | `src/app/g/[code]/page.tsx` metadata takes no guest data. No test greps the HTML. |
| 7 Slugs | Pass | Slugs are random (`src/server/slug.ts`), so reserved words and route collisions cannot be chosen by a user. |
| 8 Unpublished and expired events | Not re-checked | `tests/integration/publish.test.ts`. |
| 9 Open-tracking bots | Not re-checked | `tests/unit/open-tracking.test.ts`. |
| 10 Log retention note | **Gap (M)** | `SECURITY.md` does not mention that request logs hold guest codes. |

## 2.2 RSVP

| # | Result | Evidence |
| --- | --- | --- |
| 1-3, 5, 6 | Not re-checked | `tests/integration/rsvp.test.ts`, `src/server/services/rsvp.ts`. |
| 4 CSV formula injection | Pass | `src/server/csv.ts` prefixes cells that start with `=`, `+`, `-`, `@`, tab or CR; `tests/unit/csv.test.ts`. |

## 2.3 Auth and sessions

| # | Result | Evidence |
| --- | --- | --- |
| 1 Invite links | Pass | v0.6.0 invites (`src/server/services/invites.ts`: random 32-byte token, stored hashed). A temporary-password fallback still exists and forces a change at first login. |
| 2 Cookie flags | Pass in config | `src/server/auth.ts`: HttpOnly, SameSite=Lax, Secure in production. Not checked on the live site. |
| 3 Sessions revoked | Pass | `setClientDisabled` revokes sessions; disabled users cannot start one (`databaseHooks`). |
| 4 Login limits | Not re-checked | better-auth rate limit with hashed storage (`src/server/rate-limit.ts`). |
| 5 Token lifetime | Not re-checked | `src/server/services/invites.ts`. |
| 6 Setup lock | Pass | `tests/integration/auth.test.ts` (wrong token rejected, locked once an admin exists). Constant-time compare not re-checked. |
| 7 Origin check | Pass | `disableOriginCheck: false`, `tests/integration/auth-origin.test.ts`. |
| 8 Argon2id | Pass | `src/server/password.ts` uses argon2id. Parameters were not re-compared with today's OWASP table. |
| 9 Two-factor | Pass (new in 0.12.0) | TOTP and backup codes, optional, can be required for all admins. Login second step has no e2e test. |

## 2.4 Admin actions

| # | Result | Evidence |
| --- | --- | --- |
| 1 Role checks | Pass | Every admin action calls `requireAdmin()`; matrix tests from v0.6.0. |
| 2 Audit coverage | Pass | `logAudit` in client, package, template, setting, domain, invoice, payment actions. |
| 3 Append-only | Pass | No update or delete of the audit table in `src/`. |
| 4 Re-ask password for destructive actions | **Gap (M)** | Disable client and delete data do not ask for the admin's password again. |
| 5 Last admin | Fixed in 0.12.0 | `setClientDisabled` refuses to disable the only enabled admin. There is no demote action. Not covered by a test (the shared test database has several admins). |
| 6 "My events" scoping | Not re-checked | `tests/integration/admin-events.test.ts`. |

## 2.5 Uploads

| # | Result | Evidence |
| --- | --- | --- |
| 1 Magic bytes, no SVG | Fixed in 0.12.0 | Before, only the client-declared type was checked. `matchesImageSignature` now checks JPEG, PNG, GIF and WebP signatures for uploads and payment receipts; SVG is refused. |
| 2 Size and budget | Pass | 5 MB cap and per-package budget in `uploadImage`. |
| 3 EXIF stripping | **Gap (M)** | Images are stored as sent. Photos can carry GPS. |
| 4 Dimension cap | **Gap (M)** | Only the byte size is capped. |
| 5 Blob deletion | Pass | `deleteUpload` and event delete remove blobs (`tests/integration/privacy.test.ts`). Public, unguessable URLs are documented in the privacy notes. |
| 6 Upload rate limit | Pass | v0.6.0 note: uploads are rate limited. |

## 2.6 Custom domains

| # | Result | Evidence |
| --- | --- | --- |
| 1-6 | Not re-checked | `src/server/services/domains.ts` (ownership is verified through the Vercel API), `tests/integration/domains.test.ts`, `src/server/app-url.ts`. Middleware only covers `/i` and `/g`. |

## 2.7 Rate limiting

| # | Result | Evidence |
| --- | --- | --- |
| 1 Two-window counter | Pass | `tests/integration/rate-limit.test.ts` (no 2x burst). |
| 2 Fail closed or open | Pass | Same file ("fails closed by default and open when asked"). |
| 3 Client IP | Pass | `src/server/rate-limit.ts` prefers `x-vercel-forwarded-for`. |
| 4 Pepper rotation doc | Not re-checked | |
| 5 Cleanup | Pass | Same test file ("sweeps old buckets"). |

## 2.8 Email

| # | Result | Evidence |
| --- | --- | --- |
| 1-3 | Not re-checked | `src/server/email.ts`, `tests/integration/email.test.ts`. |
| 4 SPF, DKIM, DMARC docs | **Gap (M)** | `docs/email.md` does not describe them. |
| 5 Email-off message | Pass | "Email is not set up" strings in the guest and payment screens. |

## 2.9 Cross-cutting

| # | Result | Evidence |
| --- | --- | --- |
| 1 Headers | Pass | `tests/unit/security-headers.test.ts`. |
| 2 CSP | Pass, with a caveat | Enforced since 0.12.0. Scripts and styles still allow `'unsafe-inline'` because Next.js hydration needs it; a nonce policy would remove that (Low). |
| 3 Tenant isolation | Not re-checked | v0.6.0 permission matrix tests. |

## Open items

Tracked as GitHub issues: SECURITY.md log retention note (M), admin password re-ask for destructive actions (M), EXIF stripping (M), image dimension cap (M), SPF/DKIM/DMARC docs (M), nonce-based CSP (L).
