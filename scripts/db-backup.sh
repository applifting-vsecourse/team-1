#!/usr/bin/env bash
# Encrypted dump of the whole database (docs/ZALOHY.md). Needs docker and gpg.
# Usage: BACKUP_DATABASE_URL=… BACKUP_PASSPHRASE=… scripts/db-backup.sh <out.dump.gpg>
set -euo pipefail
out=${1:?usage: db-backup.sh <out.dump.gpg>}
: "${BACKUP_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
export BACKUP_DATABASE_URL
umask 077

# A half-written file must never pass for a backup.
trap 'rm -f "$out"' ERR

# pg_dump of the server's major version from its image: an older client refuses to dump it.
# shellcheck disable=SC2016 # the URL expands inside the container, not on the command line
docker run --rm -e BACKUP_DATABASE_URL postgres:17-alpine \
  sh -c 'pg_dump --format=custom --no-owner --no-privileges -d "$BACKUP_DATABASE_URL"' |
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --symmetric --cipher-algo AES256 --output "$out" 3<<<"$BACKUP_PASSPHRASE"
