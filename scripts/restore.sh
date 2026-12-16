#!/usr/bin/env bash
# Restores a backup made by scripts/backup.sh into a database that already has
# the NEXUS 26 migrations applied (e.g. a fresh staging project after `supabase db push`).
#
# Usage:  TARGET_DB_URL='postgresql://...' RESTORE_CONFIRM=yes scripts/restore.sh backups/nexus26-data-....sql
#
# Refuses to run against PRODUCTION_DB_URL if that variable is set to the same value.
set -euo pipefail

FILE=${1:?Pass the backup file to restore}
: "${TARGET_DB_URL:?Set TARGET_DB_URL to the database to restore into}"
PSQL=${PSQL:-psql}

if [[ "${PRODUCTION_DB_URL:-}" != "" && "$TARGET_DB_URL" == "$PRODUCTION_DB_URL" ]]; then
  echo "Refusing to restore over production. Restore into staging first." >&2
  exit 1
fi
if [[ "${RESTORE_CONFIRM:-}" != "yes" ]]; then
  echo "This loads data into the target database. Re-run with RESTORE_CONFIRM=yes." >&2
  exit 1
fi
if [[ -f "$FILE.sha256" ]]; then
  (cd "$(dirname "$FILE")" && sha256sum -c "$(basename "$FILE").sha256")
fi

# replica mode skips triggers while loading, so sign-up triggers do not create
# duplicate profiles and the audit log is loaded exactly as it was.
$PSQL "$TARGET_DB_URL" --single-transaction --variable ON_ERROR_STOP=1 \
  --command 'SET session_replication_role = replica' \
  --file "$FILE"

echo "Restore finished. Run scripts/verify-restore.sql against the target and record the result."
