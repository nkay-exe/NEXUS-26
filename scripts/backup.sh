#!/usr/bin/env bash
# Logical backup of NEXUS 26 data (the schema itself lives in supabase/migrations).
#
# Usage:  SOURCE_DB_URL='postgresql://...' scripts/backup.sh [output-dir]
#
# SOURCE_DB_URL is the Supabase "Session pooler" or direct connection string
# (Dashboard > Connect). Keep it out of the repository and shell history, e.g.
# put it in .env.backup (git-ignored) and `set -a; source .env.backup; set +a`.
#
# Needs pg_dump at least as new as the server (Supabase runs Postgres 17).
# Set PG_DUMP to use another binary, e.g. PG_DUMP="docker run --rm -i --network host postgres:17 pg_dump".
set -euo pipefail

: "${SOURCE_DB_URL:?Set SOURCE_DB_URL to the database connection string}"
PG_DUMP=${PG_DUMP:-pg_dump}
OUT_DIR=${1:-backups}
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
FILE="$OUT_DIR/nexus26-data-$STAMP.sql"

mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"

# Data only, for the tables NEXUS 26 owns (pg_dump ignores --schema when
# --table is given, so app tables are listed as table patterns), plus the auth tables that
# hold accounts and MFA factors. Role and permission definitions come from migrations.
$PG_DUMP "$SOURCE_DB_URL" \
  --data-only --no-owner --no-privileges --quote-all-identifiers \
  --table='identity.*' --table='audit.*' \
  --table=auth.users --table=auth.identities --table=auth.mfa_factors \
  --exclude-table=identity.roles --exclude-table=identity.permissions \
  --exclude-table=identity.role_permissions \
  > "$FILE"

chmod 600 "$FILE"
sha256sum "$FILE" > "$FILE.sha256"
echo "Backup written: $FILE ($(wc -c < "$FILE") bytes)"
echo "It contains personal data. Store it encrypted and delete old copies per the retention plan."
