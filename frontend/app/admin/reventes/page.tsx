import { AdminShell } from "@/components/layout/admin-shell";
import { ResalesExplorer } from "@/components/admin/resales-explorer";
import { getT } from "@/lib/i18n/server";

export default async function AdminResalesPage() {
  const t = await getT();
  return (
    <AdminShell active="/admin/reventes">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">{t("Reventes")}</h1>
        <p className="mt-1 text-sm text-ink-5">
          {t("Toutes les annonces de revente : vendeur, acheteur, prix (toujours le prix initial), dates et statut.")}
        </p>
      </div>

      <ResalesExplorer />
    </AdminShell>
  );
}
