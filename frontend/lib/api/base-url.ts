// Côté serveur, API_INTERNAL_URL (nom de service Docker).
// Dans le navigateur, même origine que la page : Next transmet /api/v1 vers l'API.
// Ainsi localhost et 127.0.0.1 fonctionnent, sans blocage du navigateur.
export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
  }
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  return `${window.location.origin}/api/v1`;
}
