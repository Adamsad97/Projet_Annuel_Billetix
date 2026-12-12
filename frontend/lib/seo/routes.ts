// Pages publiques indexables, et préfixes réservés aux comptes connectés.

export const PUBLIC_PATHS = [
  "/",
  "/evenements",
  "/aide",
  "/contact",
  "/connexion",
  "/inscription",
  "/cgu",
  "/cgv",
  "/confidentialite",
  "/cookies",
  "/mentions-legales",
] as const;

/** Préfixes exclus du crawl : espaces compte, paiement, scan et back-office. */
export const PRIVATE_PREFIXES = [
  "/admin",
  "/dashboard",
  "/profil",
  "/commande",
  "/scan",
  "/creer-evenement",
  "/auth",
  "/billets",
  "/revente",
  "/devenir-organisateur",
  "/mot-de-passe-oublie",
] as const;
