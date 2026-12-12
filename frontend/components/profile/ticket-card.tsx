"use client";

import Link from "next/link";
import { ticketStatusBadge, type ProfileTicket, type TicketStatus } from "@/lib/constants/profile";
import type { EventVisual } from "@/lib/events/use-event-visuals";
import { t } from "@/lib/i18n/translate";

// Pastilles pleines : lisibles posées sur l'affiche de l'événement.
const SOLID_BADGES: Record<TicketStatus, string> = {
  valid: "bg-emerald-500 text-white",
  used: "bg-zinc-800/90 text-white",
  for_resale: "bg-amber-500 text-zinc-950",
  cancelled: "bg-red-600 text-white",
};

/** Billet en carte : visuel de l'événement, vignette de date, statut, puis talon détachable avec la référence. */
export function TicketCard({ ticket, visual }: { ticket: ProfileTicket; visual?: EventVisual }) {
  const badge = ticketStatusBadge[ticket.status];
  const image = visual?.coverUrl ?? visual?.posterUrl ?? null;
  const isInactive = ticket.status !== "valid";

  return (
    <Link
      href={`/billets/${ticket.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-hairline-2 bg-card shadow-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-hairline-4 hover:shadow-xl hover:shadow-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div
        className={`relative aspect-[16/8] overflow-hidden ${image ? "bg-hairline-1" : (visual?.band ?? "bg-gradient-to-br from-brand to-amber-500")}`}
      >
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- visuel hébergé sur MinIO, fond flouté */}
            <img
              src={image}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- visuel hébergé sur MinIO, hors domaines gérés par next/image */}
            <img
              src={image}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className={`relative h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none ${visual?.coverUrl ? "object-cover" : "object-contain"}`}
            />
          </>
        ) : (
          <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-5xl drop-shadow-lg">
            {visual?.emoji ?? "🎫"}
          </span>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        {isInactive ? <div className="pointer-events-none absolute inset-0 bg-black/40 grayscale" /> : null}

        {ticket.dayLabel && ticket.monthLabel ? (
          <span className="absolute bottom-3 left-4 flex w-12 flex-col items-center overflow-hidden rounded-xl bg-white text-center shadow-lg">
            <span className="w-full bg-brand py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {ticket.monthLabel.replace(".", "")}
            </span>
            <span className="py-1 text-lg font-extrabold leading-none text-zinc-900">{ticket.dayLabel}</span>
          </span>
        ) : null}

        <span
          className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-md ${SOLID_BADGES[ticket.status] ?? badge.className}`}
        >
          {t(badge.label)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-1 px-5 pb-4 pt-4">
        <p className="line-clamp-1 text-base font-bold text-ink-1 transition-colors group-hover:text-brand">
          {ticket.eventName ?? ticket.title}
        </p>
        <p className="line-clamp-1 text-sm text-ink-4">
          {[ticket.categoryName, ticket.timeLabel].filter(Boolean).join(" · ")}
        </p>
        <p className="line-clamp-1 text-sm text-ink-5">{ticket.venue}</p>
        {ticket.receivedFromLabel ? (
          <p className="mt-1 text-xs font-medium text-brand">🎁 {ticket.receivedFromLabel}</p>
        ) : null}
        {ticket.resalePurchaseLabel ? (
          <p className="mt-1 text-xs font-medium text-brand">🔄 {ticket.resalePurchaseLabel}</p>
        ) : null}
      </div>

      {/* Talon : ligne pointillée et encoches, comme un billet papier. */}
      <div className="relative mt-auto flex items-center justify-between border-t border-dashed border-hairline-3 px-5 py-3">
        <span aria-hidden="true" className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-page" />
        <span aria-hidden="true" className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-page" />
        <span className="font-mono text-xs text-ink-5">{ticket.reference ? `#${ticket.reference}` : ""}</span>
        <span className="text-xs font-semibold text-ink-3 transition-colors group-hover:text-brand">
          {ticket.status === "valid" ? t("Voir le billet →") : t("Détails →")}
        </span>
      </div>
    </Link>
  );
}
