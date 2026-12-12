"use client";

// Billets dont le compte est titulaire (achetés, reçus en cadeau, rachetés
// en revente) et historique des transferts (offerts, retirés) — GET /tickets/mine.

import { useEffect, useMemo, useState, type ReactElement } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import { SearchField } from "@/components/ui/search-field";
import { GivenTicketRow } from "@/components/profile/given-ticket-row";
import { TicketRow } from "@/components/profile/ticket-row";
import { ResoldTicketRow } from "@/components/profile/resold-ticket-row";
import { WithdrawnTicketRow } from "@/components/profile/withdrawn-ticket-row";
import { getMyTickets, type ApiGivenTicket, type ApiResoldTicket, type ApiWithdrawnTicket } from "@/lib/api/tickets";
import { matchesSearch } from "@/lib/format/search";
import { apiTicketToProfileTicket } from "@/lib/mappers/profile-mappers";
import type { ProfileTicket, TicketStatus } from "@/lib/constants/profile";
import { cardClass } from "@/components/ui/card";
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

  const filtered = useMemo(() => {
    if (status === "given" || status === "resold") return [];
    if (status === "all") return searchedTickets;
    return searchedTickets.filter((ticket) => ticket.status === (status as TicketStatus));
  }, [status, searchedTickets]);

  const showGiven = status === "given" || status === "all";
  const showResold = status === "resold" || status === "all";
  const isEmpty =
    filtered.length === 0 &&
    (!showGiven || searchedGiven.length + searchedWithdrawn.length === 0) &&
    (!showResold || searchedResold.length === 0);

  // Billets actifs, offerts, retirés et revendus : une seule suite de lignes, découpée en pages
  // de la taille réglée par l'admin (list_page_size) ; retour à la page 1 si le filtre ou la recherche change.
  const ticketRows: ReactElement[] = [
    ...filtered.map((ticket) => <TicketRow key={`ticket-${ticket.id}`} ticket={ticket} />),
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
  const { pageItems, page, pageCount, setPage } = useClientPagination(ticketRows, `${status}|${search}`);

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

      <div className={cardClass("overflow-hidden")}>
        {tickets === null ? (
          <p className="px-5 py-4 text-sm text-ink-5">{error ?? t("Chargement…")}</p>
        ) : isEmpty ? (
          <p className="px-5 py-4 text-sm text-ink-5">
            {search.trim()
              ? t("Aucun billet ne correspond à votre recherche.")
              : t("Aucun billet dans cette catégorie.")}
          </p>
        ) : (
          pageItems
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} onChange={setPage} />
    </div>
  );
}
