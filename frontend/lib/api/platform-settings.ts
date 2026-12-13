import { getApiBaseUrl } from "./base-url";

/** Réglages admin lisibles publiquement (liste blanche de la passerelle, GET /platform/settings). */
export interface PublicPlatformSettings {
  list_page_size?: unknown;
  resale_seller_refund_percent?: unknown;
  resale_reservation_minutes?: unknown;
  maintenance_mode?: unknown;
  maintenance_message?: unknown;
  maintenance_end_at?: unknown;
}

/** Lecture directe, côté serveur comme navigateur ; null si l'API ne répond pas (ou pas dans le délai donné). */
export async function fetchPublicSettings(
  options: { timeoutMilliseconds?: number } = {},
): Promise<PublicPlatformSettings | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/platform/settings`, {
      cache: "no-store",
      signal: options.timeoutMilliseconds ? AbortSignal.timeout(options.timeoutMilliseconds) : undefined,
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicPlatformSettings;
  } catch {
    return null;
  }
}

// Navigateur : une seule lecture par onglet, partagée par tous les composants ; nouvel essai après un échec.
let browserSettingsRequest: Promise<PublicPlatformSettings | null> | null = null;

export function loadPublicSettings(): Promise<PublicPlatformSettings | null> {
  browserSettingsRequest ??= fetchPublicSettings().then((publicSettings) => {
    if (!publicSettings) browserSettingsRequest = null;
    return publicSettings;
  });
  return browserSettingsRequest;
}

/** Nombre fini et dans les bornes, sinon null (réglage absent ou illisible : rien n'est affiché). */
export function readBoundedNumber(value: unknown, minimum: number, maximum: number): number | null {
  const number = typeof value === "number" ? value : Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(number)) return null;
  return number < minimum || number > maximum ? null : number;
}
