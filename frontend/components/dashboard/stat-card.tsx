"use client";

import type { DashboardStat } from "@/lib/constants/dashboard";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

/** Indicateur chiffré : pastille de couleur, libellé discret, valeur en grand. */
export function StatCard({ stat }: { stat: DashboardStat }) {
  return (
    <div className={cardClass("group relative overflow-hidden p-4 sm:p-5 transition-colors hover:border-hairline-4")}>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.12] blur-2xl transition-opacity group-hover:opacity-20 ${stat.accent}`}
      />
      <p className="flex items-center gap-2 text-xs font-medium text-ink-4">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${stat.accent}`} />
        {t(stat.label)}
      </p>
      <p className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl text-ink-1">{stat.value}</p>
      {stat.trend ? (
        <p className={stat.trendPositive ? "mt-1.5 text-sm font-medium text-emerald-400" : "mt-1.5 text-sm text-ink-5"}>
          {stat.trend}
        </p>
      ) : null}
    </div>
  );
}
