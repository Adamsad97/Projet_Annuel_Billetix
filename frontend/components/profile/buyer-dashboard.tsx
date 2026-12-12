"use client";

import Link from "next/link";
import type { ProfileTicket } from "@/lib/constants/profile";
import type { EventVisual } from "@/lib/events/use-event-visuals";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { t, msg } from "@/lib/i18n/translate";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Billets valides dont l'événement n'est pas encore passé, du plus proche au plus lointain. */
export function upcomingTickets(tickets: ProfileTicket[], now = Date.now()): ProfileTicket[] {
  return tickets
    .filter(
      (ticket) => ticket.status === "valid" && ticket.startAt && new Date(ticket.startAt).getTime() >= now - DAY_MS,
    )
    .sort((first, second) => new Date(first.startAt ?? 0).getTime() - new Date(second.startAt ?? 0).getTime());
}

/** « Aujourd'hui », « Demain », « Dans 12 jours » (jours calendaires). */
function countdownLabel(startAt: string): string {
  const start = new Date(startAt);
  const today = new Date();
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((startDay - todayDay) / DAY_MS);
  if (days <= 0) return t("Aujourd'hui");
  if (days === 1) return t("Demain");
  return t("Dans {count} jours", { count: days });
}

/** Trois chiffres clés sous la bannière du profil. */
export function ProfileStats({ stats }: { stats: Array<{ label: string; value: number | null; href: string }> }) {
  return (
    <dl className="grid grid-cols-3 gap-3 sm:gap-4">
      {stats.map((stat) => (
        <Link
          key={stat.label}
          href={stat.href}
          className="group flex flex-col-reverse justify-between rounded-2xl border border-hairline-2 bg-card px-4 py-4 transition-colors hover:border-hairline-4 sm:px-5"
        >
          <dd className="mt-1 text-2xl font-bold tabular-nums text-ink-1 transition-colors group-hover:text-brand">
            {stat.value ?? "–"}
          </dd>
          <dt className="text-xs font-medium text-ink-5">{t(stat.label)}</dt>
        </Link>
      ))}
    </dl>
  );
}

/** Prochain événement : affiche en fond flouté, compte à rebours et accès direct au billet. */
export function NextEventCard({
  ticket,
  visual,
  otherCount,
  ticketCount = 1,
}: {
  ticket: ProfileTicket | null;
  visual?: EventVisual;
  /** Autres événements à venir (lien vers « Mes billets »). */
  otherCount: number;
  /** Billets détenus pour cet événement. */
  ticketCount?: number;
}) {
  if (!ticket) {
    return (
      <div className={cardClass()}>
        <EmptyState
          icon="🎟️"
          title={t("Aucun événement à venir")}
          description={t("Vos prochains billets apparaîtront ici, avec un compte à rebours jusqu'au jour J.")}
          action={{ href: "/evenements", label: t("Trouver un événement") }}
        />
      </div>
    );
  }

  const image = visual?.coverUrl ?? visual?.posterUrl ?? null;

  return (
    <section className="relative isolate overflow-hidden rounded-3xl border border-hairline-2 bg-zinc-950 text-white shadow-2xl shadow-black/30">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- visuel hébergé sur MinIO, fond décoratif flouté
        <img
          src={image}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-50 blur-2xl"
        />
      ) : (
        <div
          aria-hidden="true"
          className={`absolute inset-0 -z-10 opacity-60 ${visual?.band ?? "bg-gradient-to-br from-brand to-amber-500"}`}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/60 to-black/30"
      />

      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
        {visual?.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image
          <img
            src={visual.posterUrl}
            alt={t("Affiche : {title}", { title: ticket.eventName ?? ticket.title })}
            className="h-40 w-28 shrink-0 rounded-xl object-cover shadow-2xl ring-1 ring-white/20 sm:h-48 sm:w-36"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white/90 ring-1 ring-inset ring-white/20 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            {t("Votre prochain événement")}
          </p>
          <h2 className="mt-3 line-clamp-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {ticket.eventName ?? ticket.title}
          </h2>
          <p className="mt-2 text-sm text-white/75">
            {ticket.dateLabel}
            {ticket.timeLabel ? ` · ${ticket.timeLabel}` : ""}
          </p>
          <p className="text-sm text-white/60">{ticket.venue}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href={`/billets/${ticket.id}`} className={buttonClass("primary", "rounded-full px-5 py-2.5 text-sm")}>
              {ticketCount > 1 ? t("Voir mes {count} billets", { count: ticketCount }) : t("Voir mon billet")}
            </Link>
            {otherCount > 0 ? (
              <Link
                href="/profil/billets"
                className="rounded-full px-4 py-2.5 text-sm font-medium text-white/80 ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/10 hover:text-white"
              >
                {otherCount > 1
                  ? t("+ {count} autres événements à venir", { count: otherCount })
                  : t("+ {count} autre événement à venir", { count: otherCount })}
              </Link>
            ) : null}
          </div>
        </div>

        {ticket.startAt ? (
          <div className="shrink-0 rounded-2xl bg-white/10 px-6 py-4 text-center ring-1 ring-inset ring-white/20 backdrop-blur sm:self-start">
            <p className="text-xs font-medium uppercase tracking-wide text-white/60">{t("Jour J")}</p>
            <p className="mt-1 text-xl font-extrabold text-white">{countdownLabel(ticket.startAt)}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

const QUICK_LINKS = [
  {
    href: "/profil/billets",
    icon: "🎫",
    label: msg("Mes billets"),
    hint: msg("QR codes, cadeaux, revente"),
    tint: "from-orange-500/20",
  },
  {
    href: "/profil/commandes",
    icon: "🧾",
    label: msg("Mes commandes"),
    hint: msg("Factures et suivi"),
    tint: "from-sky-500/20",
  },
  {
    href: "/revente",
    icon: "🔁",
    label: msg("Revente"),
    hint: msg("Billets au prix initial"),
    tint: "from-emerald-500/20",
  },
  {
    href: "/profil/notifications",
    icon: "🔔",
    label: msg("Notifications"),
    hint: msg("Vos préférences d'emails"),
    tint: "from-violet-500/20",
  },
] as const;

/** Tuiles d'accès rapide aux rubriques de l'espace acheteur. */
export function QuickLinks() {
  return (
    <nav aria-label={t("Accès rapide")} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {QUICK_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`group relative overflow-hidden rounded-2xl border border-hairline-2 bg-gradient-to-br ${link.tint} to-transparent bg-card p-5 transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-hairline-4 motion-reduce:transition-none`}
        >
          <span
            aria-hidden="true"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-card text-xl shadow-sm ring-1 ring-inset ring-hairline-3 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transition-none"
          >
            {link.icon}
          </span>
          <p className="mt-4 text-sm font-bold text-ink-1">{t(link.label)}</p>
          <p className="mt-0.5 text-xs text-ink-5">{t(link.hint)}</p>
          <span
            aria-hidden="true"
            className="absolute right-4 top-4 text-ink-6 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
          >
            →
          </span>
        </Link>
      ))}
    </nav>
  );
}
