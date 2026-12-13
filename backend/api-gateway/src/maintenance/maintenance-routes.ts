/**
 * Routes encore servies pendant la maintenance, pour tout le monde : sonde de santé, réglages publics
 * (le site y lit l'état de maintenance), connexion (un admin doit pouvoir se connecter pour la lever)
 * et webhook Stripe (les paiements déjà lancés doivent aboutir). Les admins gardent tout l'accès.
 */
const ALWAYS_OPEN_PREFIXES = ["/health", "/api/v1/platform/", "/api/v1/auth/", "/api/v1/payments/webhook/"];

/** Exceptions dans les routes ouvertes : créer un compte reste fermé pendant la maintenance. */
const CLOSED_DURING_MAINTENANCE = ["/api/v1/auth/register"];

export const MAINTENANCE_ERROR_CODE = "MAINTENANCE";

export function isOpenDuringMaintenance(path: string): boolean {
  const normalizedPath = path.replace(/\/+$/, "") || "/";
  if (CLOSED_DURING_MAINTENANCE.includes(normalizedPath)) return false;
  return ALWAYS_OPEN_PREFIXES.some(
    (prefix) => normalizedPath === prefix.replace(/\/$/, "") || `${normalizedPath}/`.startsWith(prefix),
  );
}

export function isAdministratorRole(role: unknown): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}
