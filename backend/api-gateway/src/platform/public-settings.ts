/**
 * Réglages de la plateforme lisibles sans être admin, pour l'affichage du site.
 * Liste blanche : un réglage n'est publié que s'il est ajouté ici, jamais l'IBAN, les commissions ou la sécurité.
 */
export const PUBLIC_SETTING_KEYS = [
  "list_page_size",
  "resale_seller_refund_percent",
  "resale_reservation_minutes",
  "maintenance_mode",
  "maintenance_message",
  "maintenance_end_at",
] as const;

export type PublicSettings = Partial<Record<(typeof PUBLIC_SETTING_KEYS)[number], unknown>>;

export function pickPublicSettings(platformConfig: Record<string, unknown> | null | undefined): PublicSettings {
  const publicSettings: PublicSettings = {};
  for (const settingKey of PUBLIC_SETTING_KEYS) {
    if (platformConfig && settingKey in platformConfig) publicSettings[settingKey] = platformConfig[settingKey];
  }
  return publicSettings;
}
