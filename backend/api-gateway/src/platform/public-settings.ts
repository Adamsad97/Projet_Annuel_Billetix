/**
 * Réglages de la plateforme lisibles sans être admin, pour l'affichage du site.
 * Liste blanche : un réglage n'est publié que s'il est ajouté ici, jamais l'IBAN, les commissions ou la sécurité.
 */
export const PUBLIC_SETTING_KEYS = ["list_page_size"] as const;

export type PublicSettings = Partial<Record<(typeof PUBLIC_SETTING_KEYS)[number], unknown>>;

export function pickPublicSettings(config: Record<string, unknown> | null | undefined): PublicSettings {
  const settings: PublicSettings = {};
  for (const key of PUBLIC_SETTING_KEYS) {
    if (config && key in config) settings[key] = config[key];
  }
  return settings;
}
