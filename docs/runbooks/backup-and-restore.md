# Backup and restore

Supabase Free has **no automatic backups**, so backups are your job until the project moves to a
paid plan.

## What is backed up

`scripts/backup.sh` makes a data-only dump of the NEXUS 26 tables (`identity.*`, `audit.*`, except
the role and permission definitions that migrations create) and the auth tables that hold accounts
and MFA factors (`auth.users`, `auth.identities`, `auth.mfa_factors`). The schema itself is
rebuilt from `supabase/migrations`.

Backups contain personal data. They are written with owner-only file permissions to `backups/`
(git-ignored). Keep copies encrypted, off the laptop, and delete old ones on a schedule.

## Make a backup (weekly, and before every production migration)

```bash
# .env.backup (git-ignored) holds SOURCE_DB_URL=postgresql://... from Supabase > Connect
set -a; source .env.backup; set +a
scripts/backup.sh
```

`pg_dump` must be version 17 or newer. Without it, use Docker:
`PG_DUMP="docker run --rm -i --network host postgres:17 pg_dump" scripts/backup.sh`.

## Restore (always into staging first)

1. Reset the staging database, or create a fresh project, and apply migrations
   (`npx supabase db push`).
2. Run:
   ```bash
   TARGET_DB_URL=<staging connection string> PRODUCTION_DB_URL=<production connection string> \
   RESTORE_CONFIRM=yes scripts/restore.sh backups/nexus26-data-<stamp>.sql
   ```
   The script refuses to run against production and checks the file's checksum.
3. Run `scripts/verify-restore.sql` on source and target and compare the output.
4. Sign in to the restored app with a known account.
5. Record the rehearsal below.

## Rehearsal log

| Date (UTC) | Where | Result | Notes |
| --- | --- | --- | --- |
| 2026-12-16 | Local Supabase stack (Postgres 17, real Auth), reset then restored | Pass | All verify-restore counts matched (2 users, 1 MFA factor, 2 profiles, 4 role grants, 2 consents, 6 audit events); a restored learner signed in with roles intact; audit log still append-only; new audit IDs continue after the restored ones. The first attempt found and fixed a bug: pg_dump ignored `--schema` alongside `--table`, so app tables were missing. |
| _pending_ | Hosted staging project | Not yet done | Required by the Phase 2 acceptance criteria; needs the staging project to exist. |
