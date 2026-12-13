import { API_URL } from "@/api/config";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Jeton d'accès expiré : la session (session.tsx) fournit de quoi le renouveler avec le refresh token.
type AccessTokenRefresher = () => Promise<string | null>;

let accessTokenRefresher: AccessTokenRefresher | null = null;
// Un seul renouvellement à la fois : les requêtes simultanées attendent le même résultat.
let refreshInFlight: Promise<string | null> | null = null;

export function setAccessTokenRefresher(refresher: AccessTokenRefresher | null): void {
  accessTokenRefresher = refresher;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (!accessTokenRefresher) return null;
  if (!refreshInFlight) refreshInFlight = accessTokenRefresher();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

function messageFrom(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(" · ");
  }
  return fallback;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  isRetry = false,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(0, "Impossible de contacter le serveur. Vérifiez que l'API tourne et que l'adresse est joignable depuis le téléphone.");
  }

  // Session expirée : renouvellement silencieux puis une seule nouvelle tentative.
  if (response.status === 401 && token && !isRetry && !path.startsWith("/auth/")) {
    const renewedToken = await refreshAccessToken();
    if (renewedToken) return apiRequest<T>(path, options, renewedToken, true);
    throw new ApiError(401, "Votre session a expiré. Reconnectez-vous pour continuer le contrôle.");
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Réponse sans JSON.
  }

  if (!response.ok) {
    throw new ApiError(response.status, messageFrom(data, "Une erreur est survenue, veuillez réessayer."));
  }

  return data as T;
}
