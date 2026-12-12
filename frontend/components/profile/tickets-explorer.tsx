"use client";

// Billets dont le compte est titulaire (achetés, reçus en cadeau, rachetés
// en revente) et historique des transferts (offerts, retirés) — GET /tickets/mine.

import { useEffect, useMemo, useState, type ReactElement } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import { SearchField } from "@/components/ui/search-field";
import { GivenTicketRow } from "@/components/profile/given-ticket-row";
import { TicketCard } from "@/components/profile/ticket-card";
import { useEventVisuals } from "@/lib/events/use-event-visuals";
import { ResoldTicketRow } from "@/components/profile/resold-ticket-row";
import { WithdrawnTicketRow } from "@/components/profile/withdrawn-ticket-row";
import { getMyTickets, type ApiGivenTicket, type ApiResoldTicket, type ApiWithdrawnTicket } from "@/lib/api/tickets";
import { matchesSearch } from "@/lib/format/search";
import { apiTicketToProfileTicket } from "@/lib/mappers/profile-mappers";
import type { ProfileTicket, TicketStatus } from "@/lib/constants/profile";
import { cardClass } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { t, msg } from "@/lib/i18n/translate";
import { Pagination } from "@/components/ui/pagination";
import { useClientPagination } from "@/lib/pagination/use-pagination";

const filters = [
  { id: "all", label: msg("Tous") },
  { id: "valid", label: msg("Valides") },
  { id: "used", label: msg("Utilisés") },
  { id: "given", label: msg("Transferts") },
  { id: "resold", label: msg("Revendus") },
];

export function TicketsExplorer() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [tickets, setTickets] = useState<ProfileTicket[] | null>(null);
  const [given, setGiven] = useState<ApiGivenTicket[]>([]);
  const [withdrawn, setWithdrawn] = useState<ApiWithdrawnTicket[]>([]);
  const [resold, setResold] = useState<ApiResoldTicket[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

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
  const searchedTickets = useMemo(
    () => (tickets ?? []).filter((ticket) => matchesSearch(search, ticket.title, ticket.venue)),
    [tickets, search],
  );
  const searchedGiven = given.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));
  const searchedWithdrawn = withdrawn.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));
  const searchedResold = resold.filter((item) => matchesSearch(search, item.event_name, item.ticket_reference));

  // Billets valides d'abord (le plus proche en tête), puis les autres du plus récent au plus ancien.
  const filtered = useMemo(() => {
    if (status === "given" || status === "resold") return [];
    const matching =
      status === "all"
        ? searchedTickets
        : searchedTickets.filter((ticket) => ticket.status === (status as TicketStatus));
    const startOf = (ticket: ProfileTicket) => (ticket.startAt ? new Date(ticket.startAt).getTime() : 0);
    return [...matching].sort((first, second) => {
      const firstValid = first.status === "valid";
      const secondValid = second.status === "valid";
      if (firstValid !== secondValid) return firstValid ? -1 : 1;
      return firstValid ? startOf(first) - startOf(second) : startOf(second) - startOf(first);
    });
  }, [status, searchedTickets]);
  const visuals = useEventVisuals(filtered.map((ticket) => ticket.eventId));

  const showGiven = status === "given" || status === "all";
  const showResold = status === "resold" || status === "all";
  const isEmpty =
    filtered.length === 0 &&
    (!showGiven || searchedGiven.length + searchedWithdrawn.length === 0) &&
    (!showResold || searchedResold.length === 0);

  // Billets actifs, offerts, retirés et revendus : une seule suite de lignes, découpée en pages
  // de la taille réglée par l'admin (list_page_size) ; retour à la page 1 si le filtre ou la recherche change.
  const ticketCards: ReactElement[] = filtered.map((ticket) => (
    <li key={`ticket-${ticket.id}`}>
      <TicketCard ticket={ticket} visual={ticket.eventId ? visuals[ticket.eventId] : undefined} />
    </li>
  ));
  const historyRows: ReactElement[] = [
    ...(showGiven
      ? searchedGiven.map((item) => (
          <GivenTicketRow
            key={`given-${item.id}`}
            given={item}
            onChanged={() => setVersion((current) => current + 1)}
          />
        ))
      : []),
    ...(showGiven
      ? searchedWithdrawn.map((item) => <WithdrawnTicketRow key={`withdrawn-${item.id}`} item={item} />)
      : []),
    ...(showResold ? searchedResold.map((item) => <ResoldTicketRow key={`resold-${item.id}`} item={item} />) : []),
  ];
  const { pageItems, page, pageCount, setPage } = useClientPagination(ticketCards, `${status}|${search}`);

  const byStatus = (value: TicketStatus) => searchedTickets.filter((ticket) => ticket.status === value).length;
  const filterOptions = filters.map((filter) => ({
    ...filter,
    count:
      filter.id === "all"
        ? searchedTickets.length + searchedGiven.length + searchedWithdrawn.length + searchedResold.length
        : filter.id === "given"
          ? searchedGiven.length + searchedWithdrawn.length
          : filter.id === "resold"
            ? searchedResold.length
            : byStatus(filter.id as TicketStatus),
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills options={filterOptions} active={status} onChange={setStatus} />
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("Événement, lieu ou référence…")}
          className="w-full sm:max-w-xs"
        />
      </div>

      {tickets === null ? (
        <div className={cardClass()}>
          <p className="px-5 py-4 text-sm text-ink-5">{error ?? t("Chargement…")}</p>
        </div>
      ) : isEmpty ? (
        <div className={cardClass()}>
          <EmptyState
            icon="🎫"
            title={
              search.trim()
                ? t("Aucun billet ne correspond à votre recherche.")
                : t("Aucun billet dans cette catégorie.")
            }
            action={search.trim() ? undefined : { href: "/evenements", label: t("Trouver un événement") }}
          />
        </div>
      ) : (
        <>
          {pageItems.length > 0 ? (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{pageItems}</ul>
          ) : null}
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />

          {historyRows.length > 0 ? (
            <section className="mt-4">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-5">
                {t("Transferts et reventes")}
              </h2>
              <div className={cardClass("overflow-hidden")}>{historyRows}</div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
