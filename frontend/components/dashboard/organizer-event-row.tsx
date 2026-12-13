"use client";

import Link from "next/link";
import { statusBadgeStyles, type OrganizerEvent } from "@/lib/constants/dashboard";
import type { EventVisual } from "@/lib/events/use-event-visuals";
import { t } from "@/lib/i18n/translate";

/** Carte d'un événement de l'organisateur : affiche, statut, remplissage et chiffre d'affaires. */
export function OrganizerEventRow({ event, visual }: { event: OrganizerEvent; visual?: EventVisual }) {
  const badge = statusBadgeStyles[event.status];

  return (
    <Link
      href={`/dashboard/evenements/${event.id}`}
      className="group flex flex-col gap-4 rounded-2xl border border-hairline-2 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-hairline-4 hover:shadow-lg hover:shadow-black/10 sm:flex-row sm:items-center sm:gap-5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {visual?.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image
          <img
            src={visual.posterUrl}
            alt=""
            className="h-24 w-[4.5rem] shrink-0 rounded-xl object-cover ring-1 ring-hairline-3"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`flex h-24 w-[4.5rem] shrink-0 items-center justify-center rounded-xl text-3xl ${event.iconBg}`}
          >
            {event.emoji}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>{t(badge.label)}</span>
            {event.isHidden ? (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400 ring-1 ring-inset ring-amber-500/30">
                {t("Masqué au public")}
              </span>
            ) : null}
          </div>
          <h3 className="mt-1.5 truncate text-base font-bold text-ink-1 transition-colors group-hover:text-brand">
            {event.title}
          </h3>
          <p className="truncate text-sm text-ink-4">
            {event.dateLabel} · {event.venue}
          </p>

          <div className="mt-3 flex max-w-sm items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand to-amber-500"
                style={{ width: `${Math.max(event.progressPercent, event.progressPercent > 0 ? 3 : 0)}%` }}
              />
            </div>
            <span className="shrink-0 text-xs tabular-nums text-ink-5">{event.progressLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-hairline-2 pt-3 sm:block sm:border-0 sm:pt-0 sm:text-right">
        <p className="text-xl font-extrabold tabular-nums text-ink-1">{event.amountLabel}</p>
        {event.amountSubLabel ? <p className="text-xs text-ink-5">{t(event.amountSubLabel)}</p> : null}
      </div>
      <span aria-hidden="true" className="hidden text-ink-6 transition-transform group-hover:translate-x-0.5 sm:block">
        →
      </span>
    </Link>
  );
}
