"use client";

import Link from "next/link";
import { EventDistanceLabel } from "@/components/events/event-distance";
import { LocationPinIcon } from "@/components/ui/location-pin-icon";
import type { FeaturedEvent } from "@/lib/mappers/event-mappers";
import { eventPath } from "@/lib/format/event-path";
import { t } from "@/lib/i18n/translate";

/** Carte d'événement : visuel, date, titre, lieu et tarif — l'essentiel, sans surcharge. */
export function FeaturedEventCard({ event }: { event: FeaturedEvent }) {
  const location = [event.venueName, event.city].filter(Boolean).join(" · ");

  return (
    <Link
      href={eventPath(event)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-hairline-2 bg-card shadow-sm transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-hairline-4 hover:shadow-xl hover:shadow-black/20 focus-visible:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-hairline-1">
        {event.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- couverture hébergée sur MinIO, hors domaines gérés par next/image
          <img
            src={event.coverUrl}
            alt={t("Couverture : {title}", { title: event.title })}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none"
          />
        ) : event.posterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, fond décoratif flouté */}
            <img
              src={event.posterUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image */}
            <img
              src={event.posterUrl}
              alt={t("Affiche : {title}", { title: event.title })}
              loading="lazy"
              className="relative h-full w-full object-contain drop-shadow-2xl transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none"
            />
          </>
        ) : (
          <div className={`flex h-full w-full items-center justify-center ${event.band}`}>
            <span
              className="text-6xl drop-shadow-lg transition-transform duration-500 group-hover:scale-110"
              aria-hidden="true"
            >
              {event.categoryEmoji}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />

        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/15 backdrop-blur-md">
          <span aria-hidden="true">{event.categoryEmoji}</span>
          {event.categoryLabel}
        </span>

        {event.badge ? (
          <span className="absolute right-3 top-3 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white shadow-lg">
            {t(event.badge)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">{event.dateLabel}</p>

        <h3 className="mt-1.5 line-clamp-2 text-lg font-bold leading-snug text-ink-1" title={event.title}>
          {event.title}
        </h3>

        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-sm text-ink-4">
          <span className="flex shrink-0 text-ink-5">
            <LocationPinIcon size={15} />
          </span>
          <span className="truncate">{location}</span>
          <EventDistanceLabel latitude={event.latitude} longitude={event.longitude} />
        </p>

        {event.suspendedNotice !== null ? (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-ink-2">
            <span className="font-semibold">{t("Ventes momentanément suspendues.")}</span>
            {event.suspendedNotice ? (
              <span className="mt-0.5 block line-clamp-2 text-ink-3">{event.suspendedNotice}</span>
            ) : null}
          </p>
        ) : null}

        <div className="min-h-4 flex-1" />

        <div className="flex items-center justify-between gap-3 border-t border-hairline-2 pt-4">
          <span className="text-base font-bold tabular-nums text-ink-1">
            {event.priceLabel ?? (
              <span className="text-sm font-medium text-ink-5">{t("Billetterie bientôt ouverte")}</span>
            )}
          </span>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-hairline-1 text-ink-3 ring-1 ring-inset ring-hairline-3 transition-colors duration-300 group-hover:bg-brand group-hover:text-white group-hover:ring-brand"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform duration-300 group-hover:translate-x-0.5"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </div>
      </div>
    </Link>
  );
}
