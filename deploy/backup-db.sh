#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/opt/hearth/backups"
ENV_FILE="/opt/hearth/.env"
RETENTION_DAYS=14

mkdir -p "$BACKUP_DIR"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

TIMESTAMP=$(date +"%Y%m%d-%H%M%S")
OUT_FILE="${BACKUP_DIR}/hearth-${TIMESTAMP}.sql.gz"

pg_dump "$DATABASE_URL" | gzip > "$OUT_FILE"
echo "Backup saved to $OUT_FILE"

find "$BACKUP_DIR" -name "hearth-*.sql.gz" -type f -mtime +"$RETENTION_DAYS" -delete
