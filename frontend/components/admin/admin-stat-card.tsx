"use client";

import type { AdminStat } from "@/lib/mappers/admin-mappers";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

/** Indicateur chiffré du back-office : libellé discret, valeur en grand. */
export function AdminStatCard({ stat }: { stat: AdminStat }) {
  // La couleur d'état (text-amber-400…) devient une pastille : le chiffre reste sobre et lisible.
  const accentDot =
    stat.valueClassName && stat.valueClassName !== "text-ink-1" ? stat.valueClassName.replace(/^text-/, "bg-") : null;
  return (
    <div className={cardClass("p-4 transition-colors hover:border-hairline-4 sm:p-5")}>
      <p className="flex items-center gap-2 text-xs font-medium text-ink-4">
        {accentDot ? <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${accentDot}`} /> : null}
        {t(stat.label)}
      </p>
      <p className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums text-ink-1 sm:text-3xl">{stat.value}</p>
    </div>
  );
}
