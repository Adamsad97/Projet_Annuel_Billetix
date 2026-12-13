/** Réglages rangés par section ; les sections sensibles (argent, sécurité, légal) sont réservées au super admin. */
export interface SettingSection {
  id: string;
  super_admin_only: boolean;
  keys: string[];
}

export const SETTING_SECTIONS: SettingSection[] = [
  {
    id: 'security',
    super_admin_only: true,
    keys: [
      'password_min_length',
      'password_max_age_days',
      'magic_link_ttl_minutes',
      'minimum_signup_age',
      'account_lockout_threshold',
      'account_lockout_duration_minutes',
      'session_idle_timeout_minutes',
      'session_max_duration_hours',
      'session_refresh_grace_seconds',
      'sensitive_action_reauth_minutes',
      'ip_retention_days',
    ],
  },
  {
    id: 'tickets',
    super_admin_only: false,
    keys: [
      'ticket_qr_rotation_seconds',
      'ticket_qr_rotation_tolerance_steps',
      'scan_opens_before_minutes',
      'scan_closes_after_minutes',
      'ticket_qr_display_seconds',
      'ticket_transfer_max_per_ticket',
      'ticket_transfer_cutoff_hours',
      'resale_reservation_minutes',
      'resale_seller_refund_percent',
      'agent_invitation_hours',
    ],
  },
  {
    id: 'events',
    super_admin_only: false,
    keys: ['event_validation_deadline_hours', 'event_archive_delay_days', 'cancel_deadline_hours', 'postponement_refund_days', 'fill_thresholds'],
  },
  {
    id: 'orders',
    super_admin_only: false,
    keys: ['stock_reservation_ttl_seconds', 'order_abandon_timeout_minutes'],
  },
  {
    id: 'fees',
    super_admin_only: true,
    keys: [
      'commission_standard_percent',
      'commission_large_event_percent',
      'large_event_threshold',
      'free_ticket_fee_eur',
    ],
  },
  {
    id: 'payment_fees',
    super_admin_only: true,
    keys: [
      'stripe_fee_percent',
      'stripe_fee_fixed_eur',
    ],
  },
  {
    id: 'payouts',
    super_admin_only: true,
    keys: [
      'payout_delay_days',
      'iban_change_payout_hold_hours',
      'payout_early_request_min_days_after_event',
      'dispute_alert_threshold',
      'dispute_payout_block_max_days',
      'refund_alert_threshold_24h',
    ],
  },
  {
    id: 'notifications',
    super_admin_only: false,
    keys: [
      'email_max_retry_attempts',
      'email_retry_delay_minutes',
      'pdf_generation_max_retry_attempts',
      'ticket_pdf_wait_max_attempts',
      'ticket_pdf_wait_delay_seconds',
    ],
  },
  {
    id: 'legal',
    super_admin_only: true,
    keys: ['platform_legal_name', 'platform_siret', 'platform_vat_number', 'platform_address', 'platform_iban', 'platform_bic'],
  },
  {
    id: 'display',
    super_admin_only: false,
    keys: ['list_page_size'],
  },
  {
    id: 'maintenance',
    super_admin_only: false,
    keys: ['maintenance_mode', 'maintenance_message', 'maintenance_end_at'],
  },
];

const SECTION_BY_KEY = new Map(
  SETTING_SECTIONS.flatMap((section) => section.keys.map((key) => [key, section] as const)),
);

export function sectionOf(key: string): { id: string; super_admin_only: boolean } {
  const section = SECTION_BY_KEY.get(key);
  return section ? { id: section.id, super_admin_only: section.super_admin_only } : { id: 'other', super_admin_only: false };
}

/** Bornes métier des réglages numériques (au-delà du simple « c'est un nombre »). */
/** Bornes de conservation des IP : assez pour enquêter sur un incident, pas au-delà de la recommandation CNIL. */
export const IP_RETENTION_MIN_DAYS = 30;
export const IP_RETENTION_MAX_DAYS = 365;

/** Éléments par page des listes : au moins un, et pas au point de retrouver un affichage sans fin. */
export const LIST_PAGE_SIZE_MIN = 1;
export const LIST_PAGE_SIZE_MAX = 50;

export function numericBoundsError(key: string, value: number): string | null {
  if (value < 0) return 'la valeur ne peut pas être négative';
  if (key.endsWith('_percent') && value > 100) return 'pourcentage attendu entre 0 et 100';
  if (key === 'magic_link_ttl_minutes' && value > 60) return 'un lien de connexion ne doit pas rester valable plus de 60 minutes';
  if (key === 'list_page_size' && (!Number.isInteger(value) || value < LIST_PAGE_SIZE_MIN || value > LIST_PAGE_SIZE_MAX)) {
    return `nombre entier entre ${LIST_PAGE_SIZE_MIN} et ${LIST_PAGE_SIZE_MAX} attendu`;
  }
  if (key === 'ip_retention_days') {
    if (!Number.isInteger(value) || value < IP_RETENTION_MIN_DAYS) return `nombre entier de jours attendu, ${IP_RETENTION_MIN_DAYS} au minimum (enquête sur un incident)`;
    if (value > IP_RETENTION_MAX_DAYS) return `${IP_RETENTION_MAX_DAYS} jours au maximum : la CNIL recommande de 6 mois à 1 an`;
  }
  return null;
}

/** Message de maintenance : assez pour expliquer l'intervention, pas un article. */
export const MAINTENANCE_MESSAGE_MAX_LENGTH = 500;

/** Contrôle des réglages texte qui ont un format attendu (les autres acceptent toute valeur). */
export function textValueError(key: string, value: string): string | null {
  if (key === 'maintenance_message' && value.length > MAINTENANCE_MESSAGE_MAX_LENGTH) {
    return `${MAINTENANCE_MESSAGE_MAX_LENGTH} caractères au maximum`;
  }
  if (key === 'maintenance_end_at' && value !== '' && Number.isNaN(Date.parse(value))) {
    return 'date ISO 8601 attendue (ex. 2026-12-31T18:00:00.000Z), ou vide';
  }
  return null;
}
