# Backup and restore

Everything Bawwab owns lives in two places:

| Data | Where | Backup |
| --- | --- | --- |
| Users, events, guests, RSVPs, packages, settings, audit log | Neon Postgres | This document |
| Uploaded images | Vercel Blob | Vercel retains objects until deleted; the DB stores only their URLs. To self-protect, keep uploads small and re-upload after a disaster. |

Guest links are codes in the database: lose the database and every link
breaks. The database is the only thing that must be restorable.

## 1. Neon's built-in protection (first line)

- **Point-in-time restore / history**: Neon keeps a change history per
  branch. In the Neon console: Branches → your production branch →
  Restore, or create a new branch from a point in time before the damage.
- **Branching**: a branch is an instant copy-on-write snapshot. Before any
  risky operation (migration experiments, bulk edits), create a branch:
  Branches → Create branch. If things go wrong, point the app at the
  branch's connection string instead.

These cover most accidents (bad deploy, wrong delete) with zero setup.
Check your Neon plan's history window so you know how far back you can go.

## 2. pg_dump backups (second line, portable)

Run from any machine with Postgres client tools:

```bash
pg_dump "$DATABASE_URL" \
  --format=custom --no-owner --no-privileges \
  --file="bawwab-$(date +%Y%m%d-%H%M).dump"
```

Use the **pooled** connection string from the Vercel/Neon dashboard; for
large restores prefer the unpooled endpoint. Store dumps outside Neon
(your machine, an object store) so a Neon account problem cannot take the
backups with it. Dumps contain personal data (guest names, emails):
treat them like the database itself.

Suggested habit: one dump per week and one before every destructive
change, keep the last four.

## 3. Restore to a fresh Neon project

1. Create a new Neon project (or a new branch in the existing one).
2. Restore the dump:

   ```bash
   pg_restore --dbname="$NEW_DATABASE_URL" --no-owner --no-privileges bawwab-YYYYMMDD-HHMM.dump
   ```

   Restoring from a point-in-time branch instead? Skip this step: the
   branch already has the data.
3. Point the app at it: update `DATABASE_URL` (and
   `DATABASE_URL_UNPOOLED` if set) in the Vercel project environment and
   redeploy.
4. Verify: open `/api/health` (reports the DB connection), sign in as
   admin, open an event's guest list, and open one guest link
   (`/g/...`) in a private window.

## 4. Restore drill checklist (run occasionally, ~15 minutes)

- [ ] Take a `pg_dump` of production and note its size.
- [ ] Create a scratch Neon project and restore the dump into it.
- [ ] Run migrations against it if the dump is older than the code:
      `DATABASE_URL=<scratch> pnpm db:migrate`.
- [ ] Confirm row counts match expectations (users, events, guests).
- [ ] Delete the scratch project.
- [ ] Write down how long it took and anything that surprised you.

The drill matters more than the backup: an untested backup is a hope.
