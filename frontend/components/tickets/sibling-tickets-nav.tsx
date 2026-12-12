"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMyTickets, type ApiTicket } from "@/lib/api/tickets";
import { t } from "@/lib/i18n/translate";

/** « Billet 2 sur 3 » : passe d'un billet à l'autre pour un même événement, sans revenir à la liste. */
export function SiblingTicketsNav({ ticketId, eventId }: { ticketId: string; eventId: string }) {
  const [siblings, setSiblings] = useState<ApiTicket[]>([]);

  useEffect(() => {
    let cancelled = false;
    getMyTickets()
      .then((result) => {
        if (cancelled) return;
        const sameEvent = result.tickets
          .filter((ticket) => ticket.event_id === eventId)
          .sort((first, second) => first.reference.localeCompare(second.reference));
        setSiblings(sameEvent);
      })
      // Sans la liste, la page du billet reste utilisable : simplement pas de navigation.
      .catch(() => setSiblings([]));
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const index = siblings.findIndex((ticket) => ticket.id === ticketId);
  if (siblings.length < 2 || index < 0) return null;

  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  const current = siblings[index];
  const arrowClass =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline-3 bg-card text-ink-2 transition-colors hover:border-hairline-5 hover:text-ink-1";
  const disabledArrowClass =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline-2 text-ink-6 opacity-50";

  return (
    <nav aria-label={t("Billets de cet événement")} className="mb-5 flex items-center justify-between gap-3">
      {previous ? (
        <Link href={`/billets/${previous.id}`} aria-label={t("Billet précédent")} className={arrowClass}>
          ←
        </Link>
      ) : (
        <span aria-hidden="true" className={disabledArrowClass}>
          ←
        </span>
      )}

      <div className="min-w-0 text-center">
        <p className="text-sm font-semibold text-ink-1">
          {t("Billet {position} sur {total}", { position: index + 1, total: siblings.length })}
        </p>
        <p className="truncate text-xs text-ink-5">
          {current.ticket_category_name} · {current.holder_first_name} {current.holder_last_name}
        </p>
        <div className="mt-2 flex justify-center gap-1.5">
          {siblings.map((ticket, position) => (
            <Link
              key={ticket.id}
              href={`/billets/${ticket.id}`}
              aria-label={t("Billet {position}", { position: position + 1 })}
              aria-current={ticket.id === ticketId ? "page" : undefined}
              className={`h-1.5 rounded-full transition-all ${ticket.id === ticketId ? "w-6 bg-brand" : "w-1.5 bg-hairline-4 hover:bg-hairline-5"}`}
            />
          ))}
        </div>
      </div>

      {next ? (
        <Link href={`/billets/${next.id}`} aria-label={t("Billet suivant")} className={arrowClass}>
          →
        </Link>
      ) : (
        <span aria-hidden="true" className={disabledArrowClass}>
          →
        </span>
      )}
    </nav>
  );
}
