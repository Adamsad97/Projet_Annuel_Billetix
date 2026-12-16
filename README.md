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

## Arrêter

```bash
docker compose down
```

Pour repartir de bases vides (efface toutes les données) :

```bash
docker compose down -v
```
