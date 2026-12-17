#!/usr/bin/env bash
# Test automatisé de restauration d'une sauvegarde 3-2-1 BilleTix.
# Restaure les 7 bases PostgreSQL dans un conteneur PostgreSQL 16 jetable (ZÉRO impact sur la prod),
# vérifie les empreintes SHA-256, les tables, les lignes et l'archive MinIO.
#
# Usage : ./scripts/test-restore-backup.sh [chemin_vers_archive.tar.gz]
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/home/arole/billetix-backups}"
ARCHIVE="${1:-$(ls -1t "${BACKUP_DIR}/daily"/billetix-backup-*.tar.gz 2>/dev/null | head -n 1 || true)}"

if [ -z "$ARCHIVE" ] || [ ! -f "$ARCHIVE" ]; then
  echo "Erreur : aucune archive de sauvegarde trouvée dans ${BACKUP_DIR}/daily" >&2
  exit 1
fi

echo "[$(date -Is)] === Test de restauration sur : $(basename "$ARCHIVE") ==="

# 1. Vérification SHA-256 de l'archive
if [ -f "${ARCHIVE}.sha256" ]; then
  (cd "$(dirname "$ARCHIVE")" && sha256sum -c "$(basename "$ARCHIVE").sha256")
fi

WORK_DIR="$(mktemp -d "/tmp/billetix-restore-test.XXXXXX")"
PG_CID=""
cleanup() {
  if [ -n "$PG_CID" ]; then
    docker rm -f "$PG_CID" >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

tar -xzf "$ARCHIVE" -C "$WORK_DIR"

# 2. Vérification des empreintes internes
(cd "$WORK_DIR" && sha256sum -c SHA256SUMS)

# 3. Vérification de l'archive MinIO
MINIO_FILES="$(tar -tzf "${WORK_DIR}/minio/buckets.tar.gz" | grep -v '/$' | wc -l)"
echo "Archive MinIO valide : ${MINIO_FILES} fichier(s) vérifié(s)."

# 4. Démarrage d'un PostgreSQL 16 jetable isolé (aucun port exposé, aucun impact prod)
PG_CID="$(docker run -d --rm -e POSTGRES_USER=billetix -e POSTGRES_PASSWORD=restore_test_pwd -e POSTGRES_DB=postgres postgres:16-alpine)"

for _ in $(seq 1 30); do
  if docker exec "$PG_CID" pg_isready -U billetix -d postgres >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

DBS=(auth users events orders tickets payments admin_logs)

echo "Restauration et contrôle des 7 bases PostgreSQL :"
for dbname in "${DBS[@]}"; do
  dump_file="${WORK_DIR}/postgres/${dbname}.sql.gz"
  if [ ! -f "$dump_file" ]; then
    echo "ERREUR : dump manquant pour ${dbname}" >&2
    exit 1
  fi
  docker exec "$PG_CID" psql -U billetix -d postgres -v ON_ERROR_STOP=1 -q -c "CREATE DATABASE \"${dbname}\";"
  gunzip -c "$dump_file" | docker exec -i "$PG_CID" psql -U billetix -d "$dbname" --single-transaction -v ON_ERROR_STOP=1 -q >/dev/null
  table_count="$(docker exec "$PG_CID" psql -U billetix -d "$dbname" -tA -c "SELECT count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema');")"
  row_sum="$(docker exec "$PG_CID" psql -U billetix -d "$dbname" -tA -c "SELECT COALESCE(SUM(n_live_tup), 0) FROM pg_stat_user_tables;")"
  printf "  [OK] %-12s -> %s tables restaurées (%s lignes)\n" "$dbname" "$table_count" "$row_sum"
done

REPORT="${BACKUP_DIR}/last-restore-test.log"
{
  echo "Dernier test de restauration réussi : $(date -Is)"
  echo "Archive testée : $(basename "$ARCHIVE")"
  echo "Bases restaurées et validées : 7/7 (${DBS[*]})"
  echo "Fichiers MinIO vérifiés : ${MINIO_FILES}"
} > "$REPORT"

echo "[$(date -Is)] === RESTAURATION 100 % VALIDÉE (rapport : ${REPORT}) ==="
