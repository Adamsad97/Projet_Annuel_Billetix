"use client";

// Billets dont le compte est titulaire (achetés, reçus en cadeau, rachetés
// en revente) et historique des transferts (offerts, retirés) — GET /tickets/mine.
// Une carte par événement, en deux sections « À venir » et « Passés ».

import { useEffect, useMemo, useState, type ReactElement } from "react";
import { SearchField } from "@/components/ui/search-field";
import { GivenTicketRow } from "@/components/profile/given-ticket-row";
import { TicketCard, groupTicketsByEvent, type EventTicketGroup } from "@/components/profile/ticket-card";
import { NextEventCard } from "@/components/profile/buyer-dashboard";
import { ResoldTicketRow } from "@/components/profile/resold-ticket-row";
import { WithdrawnTicketRow } from "@/components/profile/withdrawn-ticket-row";
import { getMyTickets, type ApiGivenTicket, type ApiResoldTicket, type ApiWithdrawnTicket } from "@/lib/api/tickets";
import { matchesSearch } from "@/lib/format/search";
import { apiTicketToProfileTicket } from "@/lib/mappers/profile-mappers";
import type { ProfileTicket } from "@/lib/constants/profile";
import { useEventVisuals } from "@/lib/events/use-event-visuals";
import { cardClass } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { t } from "@/lib/i18n/translate";
import { Pagination } from "@/components/ui/pagination";
import { useClientPagination } from "@/lib/pagination/use-pagination";

// Un événement du jour reste « à venir » jusqu'au lendemain de son début.
const UPCOMING_GRACE_MS = 24 * 60 * 60 * 1000;

const startOf = (group: EventTicketGroup) => new Date(group.tickets[0].startAt ?? 0).getTime();

/** À venir : l'événement n'est pas passé et au moins un billet n'est ni utilisé ni annulé. */
function isUpcoming(group: EventTicketGroup, now: number): boolean {
  return (
    startOf(group) >= now - UPCOMING_GRACE_MS &&
    group.tickets.some((ticket) => ticket.status === "valid" || ticket.status === "for_resale")
  );
}

export function TicketsExplorer() {
  const [search, setSearch] = useState("");
  const [tickets, setTickets] = useState<ProfileTicket[] | null>(null);
  const [given, setGiven] = useState<ApiGivenTicket[]>([]);
  const [withdrawn, setWithdrawn] = useState<ApiWithdrawnTicket[]>([]);
  const [resold, setResold] = useState<ApiResoldTicket[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  // Instant de référence figé au chargement : le classement à venir / passé reste stable pendant la visite.
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    getMyTickets()
      .then((result) => {
        if (cancelled) return;
        setTickets(result.tickets.map(apiTicketToProfileTicket));
        setGiven(result.given);
        setWithdrawn(result.withdrawn ?? []);
        setResold(result.resold ?? []);
      })
      .catch(() => {
        if (!cancelled) setError(t("Impossible de charger vos billets pour le moment."));
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  // Recherche par événement, lieu ou référence du billet.
  const groups = useMemo(() => {
    const searched = (tickets ?? []).filter((ticket) =>
      matchesSearch(search, ticket.title, ticket.venue, ticket.reference),
    );
    return groupTicketsByEvent(searched);
  }, [tickets, search]);

  // À venir : du plus proche au plus lointain ; passés : du plus récent au plus ancien.
  const upcoming = useMemo(
    () => groups.filter((group) => isUpcoming(group, now)).sort((first, second) => startOf(first) - startOf(second)),
    [groups, now],
  );
  const past = useMemo(
    () => groups.filter((group) => !isUpcoming(group, now)).sort((first, second) => startOf(second) - startOf(first)),
    [groups, now],
  );

  const searchedGiven = given.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));
  const searchedWithdrawn = withdrawn.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));
  const searchedResold = resold.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));

  // Le prochain événement est mis en avant ; les autres suivent en grille.
  const [nextGroup, ...laterGroups] = upcoming;
  const nextTicket = nextGroup?.tickets.find((ticket) => ticket.status === "valid") ?? nextGroup?.tickets[0] ?? null;

  // Passés : découpés en pages de la taille réglée par l'admin (list_page_size).
  const { pageItems: pastPage, page, pageCount, setPage } = useClientPagination(past, search);
  const visuals = useEventVisuals([...upcoming, ...pastPage].map((group) => group.tickets[0].eventId));
  const visualOf = (group: EventTicketGroup) =>
    group.tickets[0].eventId ? visuals[group.tickets[0].eventId] : undefined;

  const historyRows: ReactElement[] = [
    ...searchedGiven.map((item) => (
      <GivenTicketRow key={`given-${item.id}`} given={item} onChanged={() => setVersion((current) => current + 1)} />
    )),
    ...searchedWithdrawn.map((item) => <WithdrawnTicketRow key={`withdrawn-${item.id}`} item={item} />),
    ...searchedResold.map((item) => <ResoldTicketRow key={`resold-${item.id}`} item={item} />),
  ];

  const isEmpty = groups.length === 0 && historyRows.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={t("Événement, lieu ou référence…")}
        className="w-full sm:max-w-sm"
      />

      {tickets === null ? (
        <div className={cardClass()}>
          <p className="px-5 py-4 text-sm text-ink-5">{error ?? t("Chargement…")}</p>
        </div>
      ) : isEmpty ? (
        <div className={cardClass()}>
          <EmptyState
            icon="🎫"
            title={
              search.trim() ? t("Aucun billet ne correspond à votre recherche.") : t("Aucun billet pour l'instant.")
            }
            action={search.trim() ? undefined : { href: "/evenements", label: t("Trouver un événement") }}
          />
        </div>
      ) : (
        <>
          <section aria-labelledby="billets-a-venir" className="flex flex-col gap-5">
            <SectionTitle id="billets-a-venir" title={t("À venir")} count={upcoming.length} />
            {nextGroup ? (
              <>
                <NextEventCard
                  ticket={nextTicket}
                  visual={visualOf(nextGroup)}
                  otherCount={0}
                  ticketCount={nextGroup.tickets.length}
                />
                {laterGroups.length > 0 ? (
                  <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {laterGroups.map((group) => (
                      <li key={group.key}>
                        <TicketCard group={group} visual={visualOf(group)} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className={cardClass("px-5 py-6 text-center text-sm text-ink-5")}>{t("Aucun événement à venir.")}</p>
            )}
          </section>

          {past.length > 0 ? (
            <section aria-labelledby="billets-passes" className="flex flex-col gap-5">
              <SectionTitle id="billets-passes" title={t("Passés")} count={past.length} />
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {pastPage.map((group) => (
                  <li key={group.key}>
                    <TicketCard group={group} visual={visualOf(group)} muted />
                  </li>
                ))}
              </ul>
              <Pagination page={page} pageCount={pageCount} onChange={setPage} />
            </section>
          ) : null}

          {historyRows.length > 0 ? (
            <section aria-labelledby="billets-historique" className="flex flex-col gap-4">
              <SectionTitle id="billets-historique" title={t("Transferts et reventes")} count={historyRows.length} />
              <div className={cardClass("overflow-hidden")}>{historyRows}</div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function SectionTitle({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink-1">
      {title}
      <span className="rounded-full bg-hairline-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-4">
        {count}
      </span>
    </h2>
  );
}
