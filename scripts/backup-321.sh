#!/usr/bin/env bash
# Sauvegarde planifiée 3-2-1 pour BilleTix (7 bases PostgreSQL + 4 buckets MinIO).
#
# Règle 3-2-1 :
#   - Copie 1 : Données de production actives (Serveur Primaire)
#   - Copie 2 : Archive locale compressée + SHA-256 dans $BACKUP_DIR/daily (rétention 14 jours)
#   - Copie 3 : Copie distante hors-nœud dans le bucket privé "backups" du MinIO du Serveur Secondaire
#               (+ réplication live des bases sur le Serveur Secondaire)
#
# Usage : ./scripts/backup-321.sh
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

LOCK_FILE="/tmp/billetix-backup-321.lock"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "[$(date -Is)] Sauvegarde 3-2-1 déjà en cours, passage ignoré."
  exit 0
fi

if [ ! -f .env ]; then
  echo "[$(date -Is)] Erreur : fichier .env introuvable." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

BACKUP_DIR="${BACKUP_DIR:-/home/arole/billetix-backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
STANDBY_HOST="${STANDBY_HOST:-192.168.1.38}"
STANDBY_MINIO_PORT="${STANDBY_MINIO_PORT:-9103}"
STAMP="$(date +%Y%m%d-%H%M%S)"
ARCHIVE_NAME="billetix-backup-${STAMP}.tar.gz"

mkdir -p "${BACKUP_DIR}/daily"
WORK_DIR="$(mktemp -d "${BACKUP_DIR}/work-${STAMP}.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

mkdir -p "${WORK_DIR}/postgres" "${WORK_DIR}/minio"

echo "[$(date -Is)] Début sauvegarde 3-2-1 (${ARCHIVE_NAME})"

# 1. Dump compressé des 7 bases PostgreSQL
DBS=(
  "auth-db:auth"
  "user-db:users"
  "event-db:events"
  "order-db:orders"
  "ticket-db:tickets"
  "payment-db:payments"
  "admin-db:admin_logs"
)

for entry in "${DBS[@]}"; do
  IFS=":" read -r service dbname <<< "$entry"
  echo "  -> Dump PostgreSQL ${service} (${dbname})"
  docker compose exec -T "$service" \
    pg_dump --clean --if-exists --no-owner --no-privileges -U "$POSTGRES_USER" "$dbname" \
    | gzip -9 > "${WORK_DIR}/postgres/${dbname}.sql.gz"
done

# 2. Export des 4 buckets MinIO depuis le conteneur minio (sans dépendre de tar dans l'image Chainguard)
echo "  -> Export des buckets MinIO (posters, avatars, invoices, documents)"
MINIO_TMP="/tmp/minio-export-${STAMP}"
docker compose exec -T minio sh -eu -c '
  mc alias set primary http://127.0.0.1:9000 "$1" "$2" >/dev/null
  rm -rf "$3" && mkdir -p "$3"
  for b in "$4" "$5" "$6" "$7"; do
    if mc ls "primary/$b" >/dev/null 2>&1; then
      mkdir -p "$3/$b"
      mc mirror --quiet "primary/$b" "$3/$b"
    fi
  done
' _ \
  "$MINIO_ROOT_USER" \
  "$MINIO_ROOT_PASSWORD" \
  "$MINIO_TMP" \
  "${MINIO_BUCKET_POSTERS:-posters}" \
  "${MINIO_BUCKET_AVATARS:-avatars}" \
  "${MINIO_BUCKET_INVOICES:-invoices}" \
  "${MINIO_BUCKET_DOCUMENTS:-documents}"

docker compose cp "minio:${MINIO_TMP}" "${WORK_DIR}/minio/data"
docker compose exec -T minio rm -rf "$MINIO_TMP"
tar -czf "${WORK_DIR}/minio/buckets.tar.gz" -C "${WORK_DIR}/minio/data" .
rm -rf "${WORK_DIR}/minio/data"

# 3. Empreintes SHA-256 internes + création de l'archive finale (Copie 2 locale)
(
  cd "$WORK_DIR"
  sha256sum postgres/*.sql.gz minio/buckets.tar.gz > SHA256SUMS
)

ARCHIVE_PATH="${BACKUP_DIR}/daily/${ARCHIVE_NAME}"
tar -czf "$ARCHIVE_PATH" -C "$WORK_DIR" .
chmod 600 "$ARCHIVE_PATH"
(cd "${BACKUP_DIR}/daily" && sha256sum "$ARCHIVE_NAME" > "${ARCHIVE_NAME}.sha256")
chmod 600 "${ARCHIVE_PATH}.sha256"

SIZE_HUMAN="$(du -h "$ARCHIVE_PATH" | awk '{print $1}')"
echo "  -> Copie 2 (locale) écrite : ${ARCHIVE_PATH} (${SIZE_HUMAN})"

# Rotation locale (rétention N jours)
find "${BACKUP_DIR}/daily" -maxdepth 1 -type f -name 'billetix-backup-*.tar.gz*' -mtime "+${RETENTION_DAYS}" -delete

# 4. Copie 3 hors-nœud : envoi de l'archive + SHA256 dans le bucket privé "backups" du Serveur Secondaire
if timeout 3 bash -c "cat < /dev/null > /dev/tcp/${STANDBY_HOST}/${STANDBY_MINIO_PORT}" 2>/dev/null; then
  echo "  -> Envoi Copie 3 (hors-nœud) vers MinIO Serveur Secondaire (${STANDBY_HOST}:${STANDBY_MINIO_PORT}/backups)"
  docker compose exec -T minio sh -eu -c '
    mc alias set standby "http://$1:$2" "$3" "$4" >/dev/null
    mc mb --ignore-existing standby/backups >/dev/null
    mc pipe "standby/backups/$5" >/dev/null
  ' _ "$STANDBY_HOST" "$STANDBY_MINIO_PORT" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" "$ARCHIVE_NAME" < "$ARCHIVE_PATH"

  docker compose exec -T minio sh -eu -c '
    mc alias set standby "http://$1:$2" "$3" "$4" >/dev/null
    mc pipe "standby/backups/$5.sha256" >/dev/null
    mc rm --recursive --force --older-than "${6}d" standby/backups/ >/dev/null 2>&1 || true
  ' _ "$STANDBY_HOST" "$STANDBY_MINIO_PORT" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" "$ARCHIVE_NAME" "$RETENTION_DAYS" < "${ARCHIVE_PATH}.sha256"
  echo "  -> Copie 3 confirmée sur standby/backups/${ARCHIVE_NAME}"
else
  echo "  -> Avertissement : Serveur Secondaire (${STANDBY_HOST}:${STANDBY_MINIO_PORT}) injoignable, Copie 3 reportée." >&2
fi

echo "[$(date -Is)] Sauvegarde 3-2-1 terminée avec succès."
