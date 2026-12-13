import { AdminShell } from "@/components/layout/admin-shell";
import { TransfersExplorer } from "@/components/admin/transfers-explorer";
import { getT } from "@/lib/i18n/server";

export default async function AdminTransfersPage() {
  const t = await getT();
  return (
    <AdminShell active="/admin/transferts">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">{t("Billets offerts")}</h1>
        <p className="mt-1 text-sm text-ink-5">
          {t(
            "Historique des transferts de billets entre comptes. Sur appel de l'expéditeur ou à sa demande en ligne, un transfert peut être annulé : le billet lui est rendu et le bénéficiaire le perd.",
          )}
        </p>
      </div>

      <TransfersExplorer />
    </AdminShell>
  );
}
