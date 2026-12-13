import { API_URL } from "@/api/config";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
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

export async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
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
