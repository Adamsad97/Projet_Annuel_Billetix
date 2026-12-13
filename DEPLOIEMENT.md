# Déploiement en production

Le site, l'API et les fichiers tournent sur un seul serveur (VPS) avec Docker. Caddy est le seul point d'entrée : il obtient les certificats HTTPS tout seul et répartit les requêtes.

| Adresse | Contenu |
|---|---|
| `https://<DOMAIN>` | le site |
| `https://<DOMAIN>/api/v1/…` | l'API (passerelle) |
| `https://<DOMAIN>/socket.io/…` | les notifications en temps réel |
| `https://stockage.<DOMAIN>` | les fichiers : affiches, logos, factures |

Le backend utilise les images publiées par la CI à chaque push sur `main`. Le site, lui, est construit sur le serveur, car ses adresses publiques sont figées au moment du build.

## 1. Louer le serveur

- Ubuntu 24.04, **8 Go de RAM minimum**, 4 processeurs, 80 Go de disque.
- Par exemple un VPS Hetzner ou OVH, pour environ 10 à 15 € par mois.
- Notez l'**adresse IP** du serveur.

## 2. Préparer le serveur

Connexion : `ssh root@<IP>`, puis :

```bash
# Docker et Docker Compose
curl -fsSL https://get.docker.com | sh

# Pare-feu : SSH, HTTP et HTTPS uniquement
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# Code du projet
git clone https://github.com/Adamsad97/Projet_Annuel_Billetix.git billetix
cd billetix
git checkout main
```

## 3. Choisir l'adresse du site

Sans nom de domaine, utilisez l'adresse gratuite **sslip.io**. Elle se construit à partir de l'IP, en remplaçant les points par des tirets.

Pour l'IP `203.0.113.10` :

```
DOMAIN=203-0-113-10.sslip.io
STORAGE_DOMAIN=stockage.203-0-113-10.sslip.io
```

Avec un vrai domaine, créez deux enregistrements DNS de type **A** vers l'IP du serveur, `billetix.fr` et `stockage.billetix.fr`, puis utilisez ces noms.

## 4. Remplir les variables

```bash
cp .env.production.example .env
nano .env
```

Remplacez chaque `A_REMPLIR`. Les adresses `https://A_REMPLIR…` reprennent la valeur de `DOMAIN`.

Secrets aléatoires (mots de passe, `JWT_*`, `IBAN_ENCRYPTION_KEY`) :

```bash
openssl rand -hex 32
```

Clé de signature des QR codes :

```bash
docker run --rm node:22-alpine node -e "console.log(require('crypto').generateKeyPairSync('ed25519').privateKey.export({format:'der',type:'pkcs8'}).toString('base64'))"
```

**Emails** : il faut un vrai serveur SMTP (Brevo, Mailjet, OVH…), sinon aucun email ne part.

## 5. Lancer

```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

- Le premier lancement prend une dizaine de minutes, le temps de construire le site.
- Au démarrage, chaque service crée ses tables grâce aux migrations : la base doit être **neuve**.
- Le compte super admin est créé à partir de `BOOTSTRAP_ADMIN_EMAIL`.

## 6. Brancher Stripe

Dans le tableau de bord Stripe, menu **Développeurs → Webhooks**, ajoutez le point de terminaison :

```
https://<DOMAIN>/api/v1/payments/webhook/stripe
```

Copiez ensuite son secret (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET` et relancez `./scripts/deploy.sh`.

## Mettre à jour le site

1. Fusionnez `develop` dans `main` et attendez que la CI publie les images (job « publish » vert).
2. Sur le serveur, lancez `./scripts/deploy.sh`.

## Commandes utiles

```bash
docker compose ps                         # état des services
docker compose logs -f api-gateway        # journaux d'un service
docker compose restart api-gateway        # redémarrer un service
```

Les commandes `docker compose` utilisent automatiquement la configuration de production grâce à `COMPOSE_FILE`, défini dans `.env`.

**Sauvegarde d'une base** (à faire régulièrement) :

```bash
docker compose exec -T order-db pg_dump -U billetix orders > sauvegarde-orders.sql
```
