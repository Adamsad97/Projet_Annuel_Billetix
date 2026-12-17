# BilleTix

Plateforme de billetterie électronique : site web (Next.js), API en microservices (NestJS), appli mobile de contrôle des billets (Expo).

Site en ligne : **https://billetix.muenappy.com**

## Prérequis

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 22 ou plus
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), lancé

## Démarrer le projet

```bash
git clone https://github.com/Adamsad97/Projet_Annuel_Billetix.git
cd Projet_Annuel_Billetix
node scripts/init-env.js
docker compose up --build
```

`init-env.js` crée le fichier `.env` et génère ses clés secrètes.

Le premier lancement prend 5 à 10 minutes. Le projet est prêt quand `[API Gateway] En écoute sur le port 4000` apparaît.

| | Adresse |
|---|---|
| Site | http://localhost:3000 |
| Emails envoyés par la plateforme | http://localhost:8025 |

Compte administrateur, créé au premier démarrage :

- Email : `admin@billetix.local`
- Mot de passe : `changeme_choisir_un_mot_de_passe_fort`

## Paiements (facultatif)

Pour acheter des billets payants, renseigner des clés Stripe de test dans `.env` (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`), puis, dans un second terminal, avec la [Stripe CLI](https://docs.stripe.com/stripe-cli) :

```bash
stripe login
stripe listen --forward-to localhost:4000/api/v1/payments/webhook/stripe
```

Copier la clé `whsec_...` affichée dans `STRIPE_WEBHOOK_SECRET` du `.env`, puis relancer :

```bash
docker compose up -d --build
```

## Appli mobile de scan (facultatif)

Installer **Expo Go** sur le téléphone, connecté au même Wi-Fi que le PC, puis :

```bash
cd mobile
npm install
npx expo start
```

Scanner le QR code affiché avec Expo Go (iPhone : avec l'appareil photo). Sous Windows, autoriser Node.js dans le pare-feu si le téléphone ne joint pas l'API.

Se connecter avec un compte agent de contrôle, invité par l'organisateur depuis la page de son événement.

## Déploiement en production

Le guide complet (VPS autonome avec Caddy) est disponible dans [DEPLOIEMENT.md](DEPLOIEMENT.md).

### Architecture bi-serveur (HestiaCP / Nginx + Serveur Secondaire)

En production sur **https://billetix.muenappy.com**, la pile tourne derrière Nginx (SSL Let's Encrypt) avec deux serveurs :

- **Serveur Primaire (Nœud 1)** : `docker-compose.yml` + `docker-compose.hestia.yml` (ports loopback `127.0.0.1:9100–9104`, aucun port base de données exposé publiquement).
- **Serveur Secondaire (Nœud 2)** : `docker-compose.yml` + `docker-compose.standby.yml` (Load Balancing Actif/Actif sur le frontend Next.js + failover automatique `backup` sur API, Realtime et MinIO).
- **Templates Nginx HestiaCP** : [deploy/hestia/](deploy/hestia/) (`billetix-app`, `billetix-storage`, `billetix-mail`).
- **CI/CD** : GitHub Actions exécute les tests/builds backend ([.github/workflows/ci.yml](.github/workflows/ci.yml)) et frontend ([.github/workflows/frontend-ci.yml](.github/workflows/frontend-ci.yml)) avant publication des images backend sur GHCR.

## Sauvegardes 3-2-1 et tests de restauration

La stratégie de sauvegarde applique la règle **3-2-1** sur les 7 bases PostgreSQL et les 4 buckets MinIO (`posters`, `avatars`, `invoices`, `documents`) :

1. **Copie 1** : données actives de production sur le Serveur Primaire.
2. **Copie 2** : archive compressée `.tar.gz` + empreinte `SHA-256` dans `/home/arole/billetix-backups/daily/` (rétention 14 jours).
3. **Copie 3 (hors-nœud)** : archive + `SHA-256` répliquées dans le bucket privé `backups` du Serveur Secondaire, en complément de la synchronisation continue toutes les 10 minutes.

```bash
# Exécuter une sauvegarde 3-2-1 manuelle
./scripts/backup-321.sh

# Tester la restauration complète dans un conteneur PostgreSQL 16 jetable (zéro impact prod)
./scripts/test-restore-backup.sh

# Synchroniser manuellement les 7 bases et MinIO vers le Serveur Secondaire
./scripts/sync-to-standby.sh
```

Planification `cron` en production :
- `*/10 * * * *` : réplication vers le Serveur Secondaire (`scripts/sync-to-standby.sh`)
- `0 3 * * *` : sauvegarde quotidienne 3-2-1 (`scripts/backup-321.sh`)
- `0 4 * * 0` : test hebdomadaire automatisé de restauration (`scripts/test-restore-backup.sh`)

## Supervision (Grafana & Prometheus)

Une pile légère Prometheus + Blackbox Exporter + Node Exporter + Grafana est fournie dans [docker-compose.monitoring.yml](docker-compose.monitoring.yml) avec un tableau de bord pré-provisionné (disponibilité des 11 microservices, Nœud 1 vs Nœud 2, latence HTTP, expiration SSL et ressources système) :

```bash
docker compose -f docker-compose.monitoring.yml up -d
```

Grafana est accessible localement sur `http://127.0.0.1:9105` (ou derrière un sous-domaine Nginx via [deploy/hestia/billetix-grafana.stpl](deploy/hestia/billetix-grafana.stpl)).

## Arrêter

```bash
docker compose down
```

Pour repartir de bases vides (efface toutes les données) :

```bash
docker compose down -v
```
