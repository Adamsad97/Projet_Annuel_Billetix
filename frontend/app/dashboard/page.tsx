"use client";

// Tableau de bord organisateur câblé sur GET /events/me/dashboard.

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { OrganizerSidebar } from "@/components/layout/organizer-sidebar";
import { StatCard } from "@/components/dashboard/stat-card";
import { OrganizerEventsExplorer } from "@/components/dashboard/organizer-events-explorer";
import { getOrganizerDashboard, getMyPayouts, getMySalesTrend, type ApiOrganizerDashboard } from "@/lib/api/organizer";
import { RevenueTrendChart } from "@/components/dashboard/revenue-trend-chart";
import { listCategories, type ApiCategory } from "@/lib/api/categories";
import { buildOrganizerDashboardStats } from "@/lib/mappers/dashboard-mappers";
import { getStoredUser } from "@/lib/auth/session";
import { ApiError } from "@/lib/api/http-error";
import { getOrganizerProfile } from "@/lib/api/organizer-profile";
import { Alert } from "@/components/ui/alert";
import { MutedMessage } from "@/components/ui/muted-message";
import { buttonClass } from "@/components/ui/button";
import { t } from "@/lib/i18n/translate";

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<ApiOrganizerDashboard | undefined>(undefined);
  const [categoriesByCode, setCategoriesByCode] = useState<Map<string, ApiCategory>>(new Map());
  const [nextPayoutDate, setNextPayoutDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  // false : aucun profil organisateur (compte créé sans), à compléter.
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFirstName(getStoredUser()?.first_name ?? "");

    let cancelled = false;
    getOrganizerProfile()
      .then(() => !cancelled && setHasProfile(true))
      .catch((err) => !cancelled && setHasProfile(!(err instanceof ApiError && err.status === 404)));
    Promise.all([
      getOrganizerDashboard(),
      getMyPayouts().catch(() => []),
      // listActive() suffit : un événement déjà créé garde toujours un code
      // valide, jamais désactivé rétroactivement (cf. CategoryService.remove).
      listCategories().catch(() => []),
    ])
      .then(([dashboardResult, payouts, categories]) => {
        if (cancelled) return;
        setDashboard(dashboardResult);
        setCategoriesByCode(new Map(categories.map((category) => [category.code, category])));
        const nextPending = payouts
          .filter((payout) => payout.status === "PENDING")
          .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0];
        setNextPayoutDate(nextPending?.scheduled_at ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : t("Impossible de charger le tableau de bord."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageShell width="7xl" sidebar={<OrganizerSidebar />}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink-1">
            {firstName ? t("Bonjour {value} 👋", { value: firstName }) : t("Tableau de bord")}
          </h1>
          <p className="mt-1 text-sm text-ink-5">{t("Les performances de tous vos événements, en un coup d'œil.")}</p>
        </div>
        <Link href="/creer-evenement" className={buttonClass("primary", "rounded-full px-5 py-2.5 text-sm lg:hidden")}>
          {t("+ Créer un événement")}
        </Link>
      </div>

      {hasProfile === false ? (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-ink-1">{t("Complétez votre profil organisateur")}</p>
            <p className="mt-0.5 text-sm text-ink-3">
              {t(
                "Nom public et présentation de votre structure : nécessaires pour la vérification d'identité et les reversements.",
              )}
            </p>
          </div>
          <Link
            href="/dashboard/profil"
            className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            {t("Compléter mon profil →")}
          </Link>
        </div>
      ) : null}

      {error ? (
        <Alert centered>{error}</Alert>
      ) : dashboard === undefined ? (
        <MutedMessage />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {buildOrganizerDashboardStats(dashboard, nextPayoutDate).map((stat) => (
              <StatCard key={stat.id} stat={stat} />
            ))}
          </div>

          {dashboard.events.length > 0 ? (
            <>
              <h2 className="mb-3 mt-10 text-lg font-bold tracking-tight text-ink-1">{t("Ventes")}</h2>
              <RevenueTrendChart loadTrend={getMySalesTrend} />
            </>
          ) : null}

          <div className="mb-4 mt-10 flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink-1">
              {t("Mes événements")}
              <span className="rounded-full bg-hairline-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-4">
                {dashboard.events.length}
              </span>
            </h2>
          </div>

          <OrganizerEventsExplorer events={dashboard.events} categoriesByCode={categoriesByCode} />
        </>
      )}
    </PageShell>
  );
}
