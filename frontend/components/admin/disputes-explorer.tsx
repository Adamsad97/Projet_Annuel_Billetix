"use client";

import { useEffect, useMemo, useState } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import { DisputeRow } from "@/components/admin/dispute-row";
import { listDisputes, type ApiDispute } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { disputeStatusFilters } from "@/lib/constants/admin-disputes";
import { MutedMessage } from "@/components/ui/muted-message";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";
import { Pagination } from "@/components/ui/pagination";
import { useClientPagination } from "@/lib/pagination/use-pagination";

export function DisputesExplorer() {
  const [status, setStatus] = useState("all");
  const [disputes, setDisputes] = useState<ApiDispute[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDisputes()
      .then(setDisputes)
      .catch((err) => setError(err instanceof ApiError ? err.message : t("Impossible de charger les litiges.")));
  }, []);

  const filtered = useMemo(() => {
    if (!disputes) return [];
    return status === "all" ? disputes : disputes.filter((dispute) => dispute.status === status);
  }, [disputes, status]);

  // Pages de la taille réglée par l'admin (list_page_size) ; retour à la page 1 si les critères changent.
  const { pageItems, page, pageCount, setPage } = useClientPagination(filtered, status);

  return (
    <div className="flex flex-col gap-5">
      <FilterPills options={disputeStatusFilters} active={status} onChange={setStatus} />

      <div className={cardClass("overflow-hidden")}>
        {disputes === null ? (
          <MutedMessage variant="list">{error ?? t("Chargement…")}</MutedMessage>
        ) : filtered.length > 0 ? (
          pageItems.map((dispute) => <DisputeRow key={dispute.id} dispute={dispute} />)
        ) : (
          <MutedMessage variant="list">
            {status === "all" ? t("Aucun litige pour le moment.") : t("Aucun litige dans cette catégorie.")}
          </MutedMessage>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} onChange={setPage} />
    </div>
  );
}
