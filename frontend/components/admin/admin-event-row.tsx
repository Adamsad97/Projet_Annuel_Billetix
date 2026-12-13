"use client";

import Link from "next/link";
import type { ApiAdminEvent } from "@/lib/api/admin";
import { shortDate as dateFormatter } from "@/lib/format/dates";
import { Badge } from "@/components/ui/badge";
import { t, msg } from "@/lib/i18n/translate";
import { numberFormat } from "@/lib/i18n/intl";
import { useEventVisuals } from "@/lib/events/use-event-visuals";

// Catégorie et statut tirés du vrai événement (event-service).
const statusBadge: Record<string, { label: string; className: string }> = {
  PUBLISHED: {
    label: msg("● Publié"),
    className: "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30",
  },
  PENDING_VALIDATION: {
    label: msg("⏳ En validation"),
    className: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  },
  DRAFT: {
    label: msg("Brouillon"),
    className: "bg-hairline-1 text-ink-4 ring-1 ring-inset ring-hairline-2",
  },
  ARCHIVED: {
    label: msg("Archivé"),
    className: "bg-hairline-1 text-ink-4 ring-1 ring-inset ring-hairline-2",
  },
  CANCELLED: {
    label: msg("✕ Annulé"),
    className: "bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-500/30",
  },
  SUSPENDED: {
    label: msg("⊘ Suspendu"),
    className: "bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-500/30",
  },
  POSTPONED: {
    label: msg("↻ Reporté"),
    className: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  },
  TERMINATED: {
    label: msg("Terminé"),
    className: "bg-hairline-1 text-ink-4 ring-1 ring-inset ring-hairline-2",
  },
};

export function AdminEventRow({ event }: { event: ApiAdminEvent }) {
  const badge = statusBadge[event.status] ?? statusBadge.DRAFT;
  // Affiche de la fiche publique ; l'emoji de la catégorie sert de repli (brouillon, pas encore publié).
  const posterUrl = useEventVisuals([event.id])[event.id]?.posterUrl ?? null;
  const ticketsLabel =
    event.status === "DRAFT" || event.status === "PENDING_VALIDATION"
      ? "—"
      : `${numberFormat().format(event.sold)} / ${numberFormat().format(event.total_quota)}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline-2 px-5 py-4 transition-colors last:border-b-0 hover:bg-hairline-1">
      <div className="flex min-w-0 items-center gap-4">
        {posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- affiche hébergée sur MinIO, hors domaines gérés par next/image
          <img src={posterUrl} alt="" className="h-14 w-11 shrink-0 rounded-lg object-cover ring-1 ring-hairline-3" />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-14 w-11 shrink-0 items-center justify-center rounded-lg bg-hairline-1 text-xl"
          >
            {event.category_emoji ?? "🎫"}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink-1">{event.title}</p>
          <p className="text-xs text-ink-5">
            {event.organizer_name} · {event.category_label} · {dateFormatter.format(new Date(event.start_date))}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm tabular-nums text-ink-4">{ticketsLabel}</span>
        <Badge tone={badge.className} size="md">
          {t(badge.label)}
        </Badge>
        <Link
          href={`/admin/evenements/${event.id}`}
          className="rounded-full border border-hairline-3 px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-5 hover:text-ink-1"
        >
          {t("Détails →")}
        </Link>
      </div>
    </div>
  );
}
