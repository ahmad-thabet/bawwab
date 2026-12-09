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

## 3. Restore runbook and drill (v0.12.0)

### When something goes wrong

1. **Stop the damage.** If a bad deploy or script is still running, roll back the deploy or disable the cron first.
2. **Pick the restore point.** Note the time just before the damage (the audit log in Admin shows admin actions with times).
3. **Make a safety copy.** In Neon, create a branch from the damaged state (Branches > Create branch), so nothing is lost if the restore goes wrong.
4. **Restore.** In Neon: Branches > your production branch > Restore, choose a point in time (or another branch) and confirm. With the API this is `POST /projects/{project}/branches/{branch}/restore` with `source_branch_id` or `source_timestamp`.
5. **Check.** Sign in as the admin, open a few events, open a guest link, and compare row counts (`select count(*)` on `user`, `event`, `guest`, `invoice`).
6. **Tell people** if data from the gap is gone (RSVPs sent during the gap need to be sent again).

If Neon itself is lost, restore a `pg_dump` file (section 2) into a new Neon project with `pg_restore --no-owner --no-privileges -d "$NEW_DATABASE_URL" file.dump`, point `DATABASE_URL` and `DATABASE_URL_UNPOOLED` at it, and redeploy. Uploaded images live in Vercel Blob and are not part of the database.

### Drill result (December 9, 2026)

Done on throwaway Neon branches only, with the demo data in the project (never on the production branch, which was only the parent of the copies):

| Step | Result |
| --- | --- |
| Create two branches from main | under 1 second each |
| Damage one copy: delete all events and guests | counts went from 1 event and 2 guests to 0 and 0 |
| Restore that branch from the other copy (Neon restore API) | 3.3 seconds until the counts matched again |
| Row counts after restore | identical to the snapshot (users 1, events 1, guests 2, invoices 0) |
| Clean up | both throwaway branches deleted |

Recovery time here is seconds because the database is tiny. Expect it to grow with data size, but Neon restores are copy-on-write, so it stays short.

Not tested: the `pg_dump` / `pg_restore` path (the drill machine had client tools version 14 and Neon runs Postgres 18, which `pg_dump` refuses). Use client tools of version 18 or newer, and try a restore once on a throwaway database before you need it.
