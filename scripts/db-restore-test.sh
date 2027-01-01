#!/usr/bin/env bash
# Restores a backup into a throwaway Postgres, prints what is in it and removes the database again.
# Usage: pnpm db:restore-test <file.dump.gpg>
# Asks for BACKUP_PASSPHRASE when it is not in the environment.
set -euo pipefail
file=${1:?usage: pnpm db:restore-test <file.dump.gpg>}
[ -r "$file" ] || { echo "Cannot read $file" >&2; exit 1; }
if [ -z "${BACKUP_PASSPHRASE:-}" ] && [ -t 0 ]; then
  read -rsp "Passphrase of the backup key: " BACKUP_PASSPHRASE; echo
fi
export BACKUP_PASSPHRASE=${BACKUP_PASSPHRASE:?}

container=togena-restore-test-$$
# Also after a failure: the restored data are personal.
trap 'docker rm -fv "$container" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$container" -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
# Over TCP: while the image sets itself up, its temporary server listens only on the socket.
for _ in $(seq 60); do
  docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done
ip=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$container")

# No stdin: the database is empty, so there is nothing to confirm.
RESTORE_DATABASE_URL="postgresql://postgres:test@$ip:5432/postgres" \
  "$(dirname "$0")/db-restore.sh" "$file" </dev/null

docker exec -i "$container" psql -X -q -v ON_ERROR_STOP=1 -U postgres <<'SQL'
SELECT
  count(*) AS tables,
  sum((xpath('/row/n/text()', query_to_xml(
    format('SELECT count(*) AS n FROM public.%I', tablename), false, true, '')))[1]::text::bigint) AS rows,
  (SELECT count(*) FROM application) AS applications,
  (SELECT count(*) FROM payment) AS payments
FROM pg_tables WHERE schemaname = 'public';
SELECT
  count(finished_at) AS migrations,
  count(*) - count(finished_at) AS unfinished,
  max(migration_name) AS last_migration
FROM _prisma_migrations WHERE rolled_back_at IS NULL;
SQL
echo "The backup can be restored. The test database is removed."
