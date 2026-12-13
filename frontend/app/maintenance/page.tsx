import type { Metadata } from "next";
import { MaintenancePreview } from "@/components/maintenance/maintenance-preview";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Maintenance — BilleTix"), robots: { index: false, follow: false } };
}

/** Aperçu de la page de maintenance, avec le message et la date enregistrés (ouvert depuis les paramètres admin). */
export default function MaintenancePage() {
  return <MaintenancePreview />;
}
