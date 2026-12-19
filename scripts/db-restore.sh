#!/usr/bin/env bash
# Replaces the `public` schema of the target database with a backup in one transaction:
# on any error the database stays as it was. Read docs/ZALOHY.md before running it.
# Usage: RESTORE_DATABASE_URL=… BACKUP_PASSPHRASE=… scripts/db-restore.sh <file.dump.gpg>
set -euo pipefail
file=${1:?usage: db-restore.sh <file.dump.gpg>}
: "${RESTORE_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
export RESTORE_DATABASE_URL

sql=$(mktemp)
trap 'rm -f "$sql"' EXIT

# The whole SQL is written out before psql starts: fed through a pipe, psql would commit
# whatever arrived before a failed decryption cut the stream.
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$file" 3<<<"$BACKUP_PASSPHRASE" |
  docker run --rm -i postgres:17-alpine pg_restore --no-owner --no-privileges -f - >"$sql"

# Fed through stdin, not a volume: where Docker cannot see the temp file (Colima, a remote daemon)
# it mounts an empty directory instead, and psql commits the DROP without restoring anything.
# shellcheck disable=SC2016 # the URL expands inside the container, not on the command line
docker run --rm -i -e RESTORE_DATABASE_URL postgres:17-alpine \
  sh -c 'psql -X -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction \
    -c "SET client_min_messages = warning" \
    -c "DROP SCHEMA IF EXISTS public CASCADE" -c "CREATE SCHEMA public" \
    -f - -d "$RESTORE_DATABASE_URL"' <"$sql"
echo "Restored $file"
