import { Navbar } from "@/components/layout/navbar";
import { CatalogueGate } from "@/components/auth/catalogue-gate";
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer";
import { SiteFooter } from "@/components/layout/site-footer";
import { getT } from "@/lib/i18n/server";

export default async function EventsPage() {
  const t = await getT();
  return (
    <CatalogueGate>
      <div className="flex flex-1 flex-col bg-page">
        <Navbar active="/evenements" />

        <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-ink-1">{t("Événements")}</h1>
            <p className="mt-1 text-sm text-ink-5">{t("Tous les événements disponibles sur BilleTix.")}</p>
          </div>

          <CatalogueExplorer />
        </main>

        <SiteFooter />
      </div>
    </CatalogueGate>
  );
}
