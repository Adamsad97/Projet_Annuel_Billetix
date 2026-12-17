#!/usr/bin/env bash
# Synchronise les 7 bases PostgreSQL et les 4 buckets MinIO depuis PC 1 (primaire)
# vers PC 2 (secours Windows / Docker Desktop) sur le réseau local.
#
# Usage manuel : ./scripts/sync-to-standby.sh
# Cron (toutes les 10 min) :
#   */10 * * * * /home/arole/annual/Projet_Annuel_Billetix/scripts/sync-to-standby.sh >> /var/log/billetix-sync.log 2>&1
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

LOCK_FILE="/tmp/billetix-sync-standby.lock"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "[$(date -Is)] Synchronisation déjà en cours, passage ignoré."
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

STANDBY_HOST="${STANDBY_HOST:-192.168.1.38}"
STANDBY_MINIO_PORT="${STANDBY_MINIO_PORT:-9103}"

# Vérifie rapidement si PC 2 est joignable (évite de bloquer si PC 2 est éteint)
if ! timeout 3 bash -c "cat < /dev/null > /dev/tcp/${STANDBY_HOST}/9201" 2>/dev/null; then
  echo "[$(date -Is)] PC 2 (${STANDBY_HOST}:9201) injoignable (éteint ou pare-feu fermé) — synchro reportée."
  exit 0
fi

echo "[$(date -Is)] Début synchronisation PC 1 -> PC 2 (${STANDBY_HOST})"

# 1. Réplication des 7 bases PostgreSQL (dump PC 1 -> restauration atomique PC 2)
DBS=(
  "auth-db:auth:9201"
  "user-db:users:9202"
  "event-db:events:9203"
  "order-db:orders:9204"
  "ticket-db:tickets:9205"
  "payment-db:payments:9206"
  "admin-db:admin_logs:9207"
)

for entry in "${DBS[@]}"; do
  IFS=":" read -r service dbname port <<< "$entry"
  echo "  -> PostgreSQL ${service} (${dbname}) vers ${STANDBY_HOST}:${port}"
  docker compose exec -T "$service" \
    pg_dump --clean --if-exists --no-owner --no-privileges -U "$POSTGRES_USER" "$dbname" \
  | docker compose exec -T -e PGPASSWORD="$POSTGRES_PASSWORD" "$service" \
    psql --single-transaction -v ON_ERROR_STOP=1 -q -h "$STANDBY_HOST" -p "$port" -U "$POSTGRES_USER" -d "$dbname"
done

# 2. Réplication des buckets MinIO (affiches, avatars, factures, documents KYC)
if timeout 3 bash -c "cat < /dev/null > /dev/tcp/${STANDBY_HOST}/${STANDBY_MINIO_PORT}" 2>/dev/null; then
  echo "  -> MinIO buckets vers ${STANDBY_HOST}:${STANDBY_MINIO_PORT}"
  docker compose exec -T minio sh -eu -c '
    mc alias set primary http://127.0.0.1:9000 "$1" "$2" >/dev/null
    mc alias set standby "http://$3:$4" "$1" "$2" >/dev/null
    for b in "$5" "$6" "$7" "$8"; do
      if mc ls "primary/$b" >/dev/null 2>&1; then
        mc mb --ignore-existing "standby/$b" >/dev/null
        mc mirror --overwrite --quiet "primary/$b" "standby/$b"
      fi
    done
  ' _ \
    "$MINIO_ROOT_USER" \
    "$MINIO_ROOT_PASSWORD" \
    "$STANDBY_HOST" \
    "$STANDBY_MINIO_PORT" \
    "${MINIO_BUCKET_POSTERS:-posters}" \
    "${MINIO_BUCKET_AVATARS:-avatars}" \
    "${MINIO_BUCKET_INVOICES:-invoices}" \
    "${MINIO_BUCKET_DOCUMENTS:-documents}"
else
  echo "  -> MinIO PC 2 (${STANDBY_HOST}:${STANDBY_MINIO_PORT}) injoignable, ignoré."
fi

echo "[$(date -Is)] Synchronisation terminée avec succès."
