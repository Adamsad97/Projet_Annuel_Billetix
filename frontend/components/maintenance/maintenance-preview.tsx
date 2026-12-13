"use client";

import { useEffect, useState } from "react";
import { MaintenanceScreen } from "@/components/maintenance/maintenance-screen";
import { fetchPublicSettings } from "@/lib/api/platform-settings";
import { readMaintenanceState, type MaintenanceState } from "@/lib/maintenance/maintenance";

/** Écran de maintenance tel que le verront les visiteurs ; « Réessayer » relit le message et la date. */
export function MaintenancePreview() {
  const [state, setState] = useState<MaintenanceState>({ enabled: true, message: "", endAt: null });
  const [checking, setChecking] = useState(true);

  async function load() {
    setChecking(true);
    const settings = await fetchPublicSettings();
    if (settings) setState({ ...readMaintenanceState(settings), enabled: true });
    setChecking(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des réglages
    void load();
  }, []);

  return <MaintenanceScreen state={state} checking={checking} onRetry={() => void load()} />;
}
