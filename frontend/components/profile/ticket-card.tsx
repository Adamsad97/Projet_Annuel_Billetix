"use client";

import Link from "next/link";
import type { ProfileTicket } from "@/lib/constants/profile";
import type { EventVisual } from "@/lib/events/use-event-visuals";
import { t } from "@/lib/i18n/translate";

/** Billets d'un même événement, présentés ensemble (une carte par événement). */
export interface EventTicketGroup {
  key: string;
  tickets: ProfileTicket[];
}

/** Regroupe les billets par événement, en gardant l'ordre de la liste reçue. */
export function groupTicketsByEvent(tickets: ProfileTicket[]): EventTicketGroup[] {
  const groups = new Map<string, ProfileTicket[]>();
  for (const ticket of tickets) {
    const key = ticket.eventId ?? ticket.id;
    groups.set(key, [...(groups.get(key) ?? []), ticket]);
  }
  return [...groups.entries()].map(([key, groupTickets]) => ({ key, tickets: groupTickets }));
}

/** Pastille de synthèse : ce que l'acheteur doit savoir d'un coup d'œil sur ses billets. */
function summaryBadge(tickets: ProfileTicket[]): { label: string; className: string } {
  const count = (status: ProfileTicket["status"]) => tickets.filter((ticket) => ticket.status === status).length;
  const forResale = count("for_resale");
  if (forResale > 0) {
    return { label: t("{count} en revente", { count: forResale }), className: "bg-amber-500 text-zinc-950" };
  }
  if (count("valid") > 0) return { label: t("✓ Valide"), className: "bg-emerald-500 text-white" };
  if (count("used") > 0) return { label: t("Utilisé"), className: "bg-zinc-800/90 text-white" };
  return { label: t("Annulé"), className: "bg-red-600 text-white" };
}

/** Carte d'un événement : affiche, vignette de date, nombre de billets, puis talon menant aux billets. */
export function TicketCard({
  group,
  visual,
  muted = false,
}: {
  group: EventTicketGroup;
  visual?: EventVisual;
  /** Événement passé : visuel atténué. */
  muted?: boolean;
}) {
  const [first] = group.tickets;
  // Le billet ouvert en premier : un billet encore utilisable s'il y en a un.
  const opened = group.tickets.find((ticket) => ticket.status === "valid") ?? first;
  const badge = summaryBadge(group.tickets);
  const image = visual?.coverUrl ?? visual?.posterUrl ?? null;
  const categories = [...new Set(group.tickets.map((ticket) => ticket.categoryName).filter(Boolean))].join(", ");
  const ticketCount = group.tickets.length;

  return (
    <Link
      href={`/billets/${opened.id}`}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-hairline-2 bg-card shadow-sm transition-[transform,box-shadow,border-color,opacity] duration-300 hover:-translate-y-1 hover:border-hairline-4 hover:shadow-xl hover:shadow-black/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${muted ? "opacity-75 hover:opacity-100" : ""}`}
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
              className={`relative h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none ${visual?.coverUrl ? "object-cover" : "object-contain"} ${muted ? "grayscale" : ""}`}
            />
          </>
        ) : (
          <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-5xl drop-shadow-lg">
            {visual?.emoji ?? "🎫"}
          </span>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

        {first.dayLabel && first.monthLabel ? (
          <span className="absolute bottom-3 left-4 flex w-12 flex-col items-center overflow-hidden rounded-xl bg-white text-center shadow-lg">
            <span className="w-full bg-brand py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {first.monthLabel.replace(".", "")}
            </span>
            <span className="py-1 text-lg font-extrabold leading-none text-zinc-900">{first.dayLabel}</span>
          </span>
        ) : null}

        <span
          className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-md ${badge.className}`}
        >
          {badge.label}
        </span>

        {ticketCount > 1 ? (
          // Pile de billets : rappelle qu'il y a plusieurs billets derrière la carte.
          <span className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-md">
            <span aria-hidden="true">🎟️</span>
            {t("{count} billets", { count: ticketCount })}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-1 px-5 pb-4 pt-4">
        <p className="line-clamp-1 text-base font-bold text-ink-1 transition-colors group-hover:text-brand">
          {first.eventName ?? first.title}
        </p>
        <p className="line-clamp-1 text-sm text-ink-4">{[categories, first.timeLabel].filter(Boolean).join(" · ")}</p>
        <p className="line-clamp-1 text-sm text-ink-5">{first.venue}</p>
        {first.receivedFromLabel ? (
          <p className="mt-1 text-xs font-medium text-brand">🎁 {first.receivedFromLabel}</p>
        ) : null}
        {first.resalePurchaseLabel ? (
          <p className="mt-1 text-xs font-medium text-brand">🔄 {first.resalePurchaseLabel}</p>
        ) : null}
      </div>

      {/* Talon : ligne pointillée et encoches, comme un billet papier. */}
      <div className="relative mt-auto flex items-center justify-between border-t border-dashed border-hairline-3 px-5 py-3">
        <span aria-hidden="true" className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-page" />
        <span aria-hidden="true" className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-page" />
        <span className="font-mono text-xs text-ink-5">
          {ticketCount === 1 && opened.reference ? `#${opened.reference}` : ""}
        </span>
        <span className="text-xs font-semibold text-ink-3 transition-colors group-hover:text-brand">
          {muted ? t("Détails →") : ticketCount > 1 ? t("Voir mes billets →") : t("Voir le billet →")}
        </span>
      </div>
    </Link>
  );
}
