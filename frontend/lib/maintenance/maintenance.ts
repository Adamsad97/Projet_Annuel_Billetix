// Mode maintenance (réglages admin maintenance_mode, maintenance_message, maintenance_end_at).

import type { PublicPlatformSettings } from "@/lib/api/platform-settings";

export interface MaintenanceState {
  enabled: boolean;
  /** Message de l'admin ; vide : aucun message affiché. */
  message: string;
  /** Retour prévu, en ISO 8601 ; null : non communiqué. */
  endAt: string | null;
}

export const MAINTENANCE_OFF: MaintenanceState = { enabled: false, message: "", endAt: null };

/** Code d'erreur de la passerelle quand elle refuse une requête pendant la maintenance. */
export const MAINTENANCE_ERROR_CODE = "MAINTENANCE";

/** Émis quand l'API répond « en maintenance » : l'affichage vérifie aussitôt l'état. */
export const MAINTENANCE_DETECTED_EVENT = "billetix:maintenance-detected";

/** Pages encore accessibles : connexion (un admin doit pouvoir se connecter), back-office et aperçu. */
const PAGES_OPEN_DURING_MAINTENANCE = ["/connexion", "/auth", "/mot-de-passe-oublie", "/admin", "/maintenance"];

export function readMaintenanceState(settings: PublicPlatformSettings | null | undefined): MaintenanceState {
  if (!settings) return MAINTENANCE_OFF;
  const message = typeof settings.maintenance_message === "string" ? settings.maintenance_message.trim() : "";
  const rawEndAt = typeof settings.maintenance_end_at === "string" ? settings.maintenance_end_at.trim() : "";
  return {
    enabled: settings.maintenance_mode === true || settings.maintenance_mode === "true",
    message,
    endAt: rawEndAt && !Number.isNaN(Date.parse(rawEndAt)) ? rawEndAt : null,
  };
}

export function isPageOpenDuringMaintenance(pathname: string): boolean {
  return PAGES_OPEN_DURING_MAINTENANCE.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

/** Temps restant avant le retour prévu, découpé pour l'affichage ; null si l'heure est passée. */
export function remainingUntil(endAt: string, now: number): { days: number; hours: number; minutes: number } | null {
  const remainingMilliseconds = Date.parse(endAt) - now;
  if (!(remainingMilliseconds > 0)) return null;
  const totalMinutes = Math.ceil(remainingMilliseconds / 60_000);
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  };
}

export function signalMaintenanceResponse(status: number, code: string | undefined): void {
  if (status === 503 && code === MAINTENANCE_ERROR_CODE && typeof window !== "undefined") {
    window.dispatchEvent(new Event(MAINTENANCE_DETECTED_EVENT));
  }
}
