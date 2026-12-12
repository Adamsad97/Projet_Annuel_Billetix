"use client";

import type { AdminStat } from "@/lib/mappers/admin-mappers";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

/** Indicateur chiffré du back-office : libellé discret, valeur en grand. */
export function AdminStatCard({ stat }: { stat: AdminStat }) {
  return (
    <div className={cardClass("p-4 transition-colors hover:border-hairline-4 sm:p-5")}>
      <p className="text-xs font-medium text-ink-4">{t(stat.label)}</p>
      <p
        className={`mt-3 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${stat.valueClassName ?? "text-ink-1"}`}
      >
        {stat.value}
      </p>
    </div>
  );
}
