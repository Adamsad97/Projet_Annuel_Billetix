#!/usr/bin/env bash
# Déploiement de production, à lancer sur le serveur depuis le dossier du projet :
#   ./scripts/deploy.sh
# Récupère le code, télécharge les images du backend publiées par la CI,
# construit le site, puis redémarre la pile. Voir DEPLOIEMENT.md.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Fichier .env absent : cp .env.production.example .env, puis le compléter." >&2
  exit 1
fi
if grep -q "A_REMPLIR" .env; then
  echo "Des valeurs « A_REMPLIR » restent dans .env :" >&2
  grep -n "A_REMPLIR" .env | cut -d= -f1 >&2
  exit 1
fi

export COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml

echo "→ Récupération du code"
git pull --ff-only

echo "→ Téléchargement des images (backend publié par la CI, bases, proxy)"
docker compose config --services | grep -vx frontend | xargs docker compose pull

echo "→ Construction du site avec les adresses publiques"
docker compose build frontend

echo "→ Démarrage de la pile"
docker compose up -d --no-build --remove-orphans --wait --wait-timeout 600

echo "→ Nettoyage des anciennes images"
docker image prune -f > /dev/null

docker compose ps --format "table {{.Service}}\t{{.Status}}"
domain=$(grep -E "^DOMAIN=" .env | cut -d= -f2)
echo "Site en ligne : https://${domain}"
