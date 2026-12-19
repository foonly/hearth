#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/opt/hearth/backups"
ENV_FILE="/opt/hearth/.env"
RETENTION_DAYS=14

mkdir -p "$BACKUP_DIR"

if [[ -z "${DATABASE_URL:-}" && -f "$ENV_FILE" ]]; then
  DATABASE_URL=$(grep -E '^DATABASE_URL=' "$ENV_FILE" | head -n 1 | cut -d '=' -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")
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
