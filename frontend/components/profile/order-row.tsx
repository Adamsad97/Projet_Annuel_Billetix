"use client";

import Link from "next/link";
import { orderStatusBadge, type ProfileOrder } from "@/lib/constants/profile";
import type { EventVisual } from "@/lib/events/use-event-visuals";
import { t } from "@/lib/i18n/translate";

/** Commande en carte : affiche de l'événement, référence, montant et statut. */
export function OrderRow({ order, visual }: { order: ProfileOrder; visual?: EventVisual }) {
  const badge = orderStatusBadge[order.status];
  const image = visual?.posterUrl ?? visual?.coverUrl ?? null;

  return (
    <Link
      href={`/profil/commandes/${order.id ?? order.reference}`}
      className="group flex items-center gap-4 rounded-2xl border border-hairline-2 bg-card p-3 pr-5 shadow-sm transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-hairline-4 hover:shadow-lg hover:shadow-black/15 motion-reduce:transition-none sm:gap-5"
    >
      <span
        aria-hidden="true"
        className={`relative flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl text-2xl shadow-md ${image ? "bg-hairline-1" : (visual?.band ?? "bg-gradient-to-br from-brand to-amber-500")}`}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          (visual?.emoji ?? "🧾")
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold text-ink-1 transition-colors group-hover:text-brand">
          {order.eventName ?? order.reference}
        </p>
        <p className="mt-0.5 truncate text-sm text-ink-4">
          {[order.eventDateLabel, order.ticketCountLabel].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 truncate text-xs text-ink-5">
          <span className="font-mono">{order.reference}</span> · {order.dateLabel}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="text-lg font-extrabold tabular-nums text-ink-1">{order.amountLabel}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>{t(badge.label)}</span>
      </div>
    </Link>
  );
}
