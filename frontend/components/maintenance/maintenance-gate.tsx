"use client";

// Remplace le site par l'écran de maintenance pour les visiteurs ; les admins gardent l'accès, avec un bandeau de rappel.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { MaintenanceScreen } from "@/components/maintenance/maintenance-screen";
import { fetchPublicSettings } from "@/lib/api/platform-settings";
import { isAdminRole } from "@/lib/auth/preview";
import { getStoredUser, SESSION_ENDED_EVENT } from "@/lib/auth/session";
import {
  isPageOpenDuringMaintenance,
  MAINTENANCE_DETECTED_EVENT,
  readMaintenanceState,
  type MaintenanceState,
} from "@/lib/maintenance/maintenance";
import { t } from "@/lib/i18n/translate";

// Fréquence de vérification pendant la maintenance (réglage d'interface).
const MAINTENANCE_POLL_MILLISECONDS = 30_000;

export function MaintenanceGate({ initialState, children }: { initialState: MaintenanceState; children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState(initialState);
  const [checking, setChecking] = useState(false);
  // Rôle lu après le montage (stocké dans le navigateur) : le rendu serveur traite tout le monde en visiteur.
  const [isAdministrator, setIsAdministrator] = useState(false);

  const refreshState = useCallback(async () => {
    setChecking(true);
    const settings = await fetchPublicSettings();
    // API injoignable : l'état connu est gardé.
    if (settings) setState(readMaintenanceState(settings));
    setChecking(false);
  }, []);

  useEffect(() => {
    const syncRole = () => setIsAdministrator(isAdminRole(getStoredUser()?.role));
    syncRole();
    window.addEventListener(SESSION_ENDED_EVENT, syncRole);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, syncRole);
  }, [pathname]);

  // Chaque changement de page relit l'état, comme une réponse « en maintenance » de l'API.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture de l'état serveur à chaque navigation
    void refreshState();
  }, [pathname, refreshState]);

  useEffect(() => {
    const onDetected = () => void refreshState();
    window.addEventListener(MAINTENANCE_DETECTED_EVENT, onDetected);
    return () => window.removeEventListener(MAINTENANCE_DETECTED_EVENT, onDetected);
  }, [refreshState]);

  const blocked = state.enabled && !isAdministrator && !isPageOpenDuringMaintenance(pathname);

  useEffect(() => {
    if (!blocked) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshState();
    }, MAINTENANCE_POLL_MILLISECONDS);
    return () => window.clearInterval(timer);
  }, [blocked, refreshState]);

  if (blocked) return <MaintenanceScreen state={state} checking={checking} onRetry={() => void refreshState()} />;

  return (
    <>
      {state.enabled && isAdministrator ? <AdministratorBanner /> : null}
      {children}
    </>
  );
}

function AdministratorBanner() {
  return (
    <div role="status" className="border-b border-warning/40 bg-warning/15 px-4 py-2 text-sm text-ink-1">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p>
          <span className="font-semibold">{t("🛠 Mode maintenance actif")}</span>
          <span className="text-ink-3">
            {" "}
            {t("— les visiteurs voient la page de maintenance ; vous gardez l'accès en tant qu'administrateur.")}
          </span>
        </p>
        <Link href="/admin/parametres" className="font-semibold text-link hover:text-link-hover">
          {t("Gérer la maintenance")}
        </Link>
      </div>
    </div>
  );
}
