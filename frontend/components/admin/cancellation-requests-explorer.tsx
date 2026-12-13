"use client";

// Liste des demandes d'annulation ou de report (GET /admin/cancellation-requests). Le
// traitement (échange, accepter, refuser) se fait sur la fiche de l'événement.

import Link from "next/link";
import { useEffect, useState } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import {
  cancellationStatusLabels,
  changeRequestKindLabels,
  listCancellationRequests,
  type ApiCancellationRequest,
  type CancellationStatus,
} from "@/lib/api/cancellation";
import { ApiError } from "@/lib/api/http-error";
import { dateTime } from "@/lib/format/dates";
import { Alert } from "@/components/ui/alert";
import { MutedMessage } from "@/components/ui/muted-message";
import { cardClass } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { offsetOf, pageCountOf } from "@/lib/pagination/paginate";
import { usePageSize } from "@/lib/pagination/use-pagination";
import { t, msg } from "@/lib/i18n/translate";

const statusFilters: { id: "all" | CancellationStatus; label: string }[] = [
  { id: "PENDING", label: msg("En attente") },
  { id: "all", label: msg("Toutes") },
  { id: "APPROVED", label: msg("Acceptées") },
  { id: "REJECTED", label: msg("Refusées") },
  { id: "WITHDRAWN", label: msg("Retirées") },
];

export function CancellationRequestsExplorer() {
  const [status, setStatus] = useState<"all" | CancellationStatus>("PENDING");
  const [requests, setRequests] = useState<ApiCancellationRequest[] | null>(null);
  const [total, setTotal] = useState(0);
  // Éléments par page réglés par l'admin (list_page_size) ; pages numérotées à partir de 1.
  const pageSize = usePageSize();
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const query = (offset: number) =>
    listCancellationRequests({ status: status === "all" ? undefined : status, limit: pageSize, offset });

  // Un filtre ou un tri change : retour à la première page.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remise à la page 1 quand les critères changent
    setPage(1);
  }, [status]);

  useEffect(() => {
    query(offsetOf(page, pageSize))
      .then((result) => {
        setRequests(result.data);
        setTotal(result.total);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t("Impossible de charger les demandes.")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page, pageSize]);

  return (
    <div className="flex flex-col gap-5">
      <FilterPills
        options={statusFilters}
        active={status}
        onChange={(id) => setStatus(id as "all" | CancellationStatus)}
      />

      {error ? <Alert>{error}</Alert> : null}

      {requests ? (
        <p className="text-sm text-ink-5" role="status">
          {total > 1 ? t("{count} demandes", { count: total }) : t("{count} demande", { count: total })}
        </p>
      ) : null}

      <div className={cardClass("overflow-hidden")}>
        {requests === null ? (
          <MutedMessage variant="list" />
        ) : requests.length === 0 ? (
          <MutedMessage variant="list">
            {status === "PENDING" ? t("Aucune demande en attente.") : t("Aucune demande dans cette catégorie.")}
          </MutedMessage>
        ) : (
          requests.map((request) => {
            const badge = cancellationStatusLabels[request.status];
            const lastMessage = request.messages[request.messages.length - 1];
            return (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline-1 px-5 py-4 last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink-1">{request.event_title ?? t("Événement")}</p>
                    <Badge tone={changeRequestKindLabels[request.kind ?? "CANCELLATION"].className}>
                      {t(changeRequestKindLabels[request.kind ?? "CANCELLATION"].badge)}
                    </Badge>
                    <Badge tone={badge.className}>{t(badge.label)}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-5">
                    {request.organizer_name ?? t("Organisateur")} ·{" "}
                    {t("demandée le {date}", { date: dateTime.format(new Date(request.created_at)) })} ·{" "}
                    {request.messages.length > 1
                      ? t("{count} messages", { count: request.messages.length })
                      : t("{count} message", { count: request.messages.length })}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-3">
                    {lastMessage
                      ? `${lastMessage.author_role === "ADMIN" ? t("Administration") : t("Organisateur")} : ${lastMessage.message}`
                      : `Motif : ${request.reason}`}
                  </p>
                </div>
                <Link
                  href={`/admin/evenements/${request.event_id}`}
                  className="shrink-0 rounded-lg bg-hairline-1 px-3 py-1.5 text-xs font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
                >
                  {request.status === "PENDING" ? t("Traiter") : t("Consulter")}
                </Link>
              </div>
            );
          })
        )}
      </div>

      <Pagination page={page} pageCount={pageCountOf(total, pageSize)} onChange={setPage} />
    </div>
  );
}
