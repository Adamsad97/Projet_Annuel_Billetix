"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EventDistanceChip } from "@/components/events/event-distance";
import { CountryFlag } from "@/components/home/country-flag";
import { LocationPinIcon } from "@/components/ui/location-pin-icon";
import type { FeaturedEvent } from "@/lib/mappers/event-mappers";
import { eventPath } from "@/lib/format/event-path";
import { t } from "@/lib/i18n/translate";

/** Carte « À la une » : affiche sur fond flouté, pastilles date, pays, distance, tarif et catégorie. */
export function FeaturedEventCard({ event }: { event: FeaturedEvent }) {
  return (
    <Link
      href={eventPath(event)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-hairline-2 bg-card transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1.5 hover:scale-[1.02] hover:border-hairline-4 hover:shadow-2xl hover:shadow-black/15 focus-visible:-translate-y-1.5 focus-visible:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100"
    >
      <div className="relative aspect-[16/9.5] overflow-hidden">
        {event.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- couverture hébergée sur MinIO, hors domaines gérés par next/image
          <img
            src={event.coverUrl}
            alt={t("Couverture : {title}", { title: event.title })}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : event.posterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, fond décoratif flouté */}
            <img
              src={event.posterUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image */}
            <img
              src={event.posterUrl}
              alt={t("Affiche : {title}", { title: event.title })}
              loading="lazy"
              className="relative h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
            />
          </>
        ) : (
          <div className={`flex h-full w-full items-center justify-center ${event.band}`}>
            <span className="text-6xl opacity-90" aria-hidden="true">
              {event.categoryEmoji}
            </span>
          </div>
        )}

        {/* Seuls les événements validés par l'équipe sont publiés. */}
        <span
          title={t("Événement vérifié par BilleTix")}
          className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md ring-2 ring-white/80"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <span className="sr-only">{t("Événement vérifié")}</span>
        </span>

        {event.badge ? (
          <span className="absolute right-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
            {t(event.badge)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="truncate text-xl font-bold text-ink-1" title={event.title}>
          {event.title}
        </h3>

        <p className="flex items-center gap-2 truncate text-sm font-medium text-brand">
          <LocationPinIcon size={18} />
          <span className="truncate">{event.venueName}</span>
        </p>

        {event.suspendedNotice !== null ? (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-ink-2">
            <span className="font-semibold">{t("Ventes momentanément suspendues.")}</span>
            {event.suspendedNotice ? (
              <span className="mt-0.5 block line-clamp-2 text-ink-3">{event.suspendedNotice}</span>
            ) : null}
          </p>
        ) : null}

        <ul className="mt-1 flex flex-wrap gap-2">
          <Chip icon={<CalendarIcon />}>{event.dateLabel}</Chip>
          <Chip icon={<CountryFlag country={event.country} />}>{event.country}</Chip>
          <EventDistanceChip latitude={event.latitude} longitude={event.longitude} />
          {event.priceLabel ? <Chip icon={<TicketIcon />}>{event.priceLabel}</Chip> : null}
          <Chip icon={<FolderIcon />}>{event.categoryLabel}</Chip>
        </ul>
      </div>
    </Link>
  );
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-full border border-hairline-3 px-3 py-1.5 text-sm text-ink-3">
      <span className="flex shrink-0 text-ink-4">{icon}</span>
      {children}
    </li>
  );
}

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function TicketIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" />
      <path d="M14 6v12" strokeDasharray="2 2" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    </svg>
  );
}
