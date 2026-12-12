"use client";

// Reventes réelles : résumé en liste, détail à la demande via « Consulter ».

import { useEffect, useState } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import { SearchInput } from "@/components/admin/search-input";
import { DetailDialog, DetailSection } from "@/components/ui/detail-dialog";
import { listResales, type ApiAdminResale } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { resaleStatusBadge } from "@/lib/mappers/resale-mappers";
import { euros as currency } from "@/lib/format/money";
import { dateTime as dateTimeFormatter } from "@/lib/format/dates";
import { cardClass } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { t, msg } from "@/lib/i18n/translate";
import { usePageSize } from "@/lib/pagination/use-pagination";

const statusFilters = [
  { id: "all", label: msg("Toutes") },
  { id: "LISTED", label: msg("En vente") },
  { id: "RESERVED", label: msg("Paiement en cours") },
  { id: "SOLD", label: msg("Vendues") },
  { id: "WITHDRAWN", label: msg("Retirées") },
  { id: "EXPIRED", label: msg("Expirées") },
];

function Account({ account }: { account: ApiAdminResale["seller"] }) {
  if (!account) return <span className="text-ink-5">—</span>;
  return (
    <>
      <p className="text-ink-1">
        {account.first_name} {account.last_name}
      </p>
      <p className="text-xs text-ink-5">{account.email}</p>
    </>
  );
}

export function ResalesExplorer() {
  // Éléments par page réglés par l'admin (list_page_size).
  const pageSize = usePageSize();
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [resales, setResales] = useState<ApiAdminResale[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ApiAdminResale | null>(null);

  // Recherche différée (300ms) pour éviter une requête à chaque frappe.
  useEffect(() => {
    const timeout = setTimeout(() => {
      listResales({
        status: status === "all" ? undefined : status,
        q: search.trim() || undefined,
        page,
        limit: pageSize,
      })
        .then((result) => {
          setResales(result.data);
          setTotal(result.total);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : t("Impossible de charger les reventes.")));
    }, 300);
    return () => clearTimeout(timeout);
  }, [status, search, page, pageSize]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          options={statusFilters}
          active={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t("Référence, événement ou email d'un compte…")}
        />
      </div>
      <p className="text-sm text-ink-5">
        {total > 1 ? t("{count} annonces", { count: total }) : t("{count} annonce", { count: total })}
      </p>

      <div className={cardClass("overflow-x-auto")}>
        {resales === null ? (
          <p className="px-5 py-4 text-sm text-ink-5">{error ?? t("Chargement…")}</p>
        ) : resales.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-5">{t("Aucune revente.")}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline-1 text-xs uppercase tracking-wide text-ink-5">
              <tr>
                <th className="px-5 py-3 font-semibold">{t("Mise en vente")}</th>
                <th className="px-5 py-3 font-semibold">{t("Billet")}</th>
                <th className="px-5 py-3 font-semibold">{t("Événement")}</th>
                <th className="px-5 py-3 font-semibold">{t("Statut")}</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {resales.map((resale) => {
                const badge = resaleStatusBadge[resale.status];
                return (
                  <tr key={resale.id} className="border-b border-hairline-1 last:border-b-0">
                    <td className="whitespace-nowrap px-5 py-3 text-ink-3">
                      {dateTimeFormatter.format(new Date(resale.listed_at))}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-ink-1">
                      {resale.ticket_reference ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-ink-3">{resale.event_name ?? "—"}</td>
                    <td className="px-5 py-3">
                      <Badge tone={badge.className} size="md" className="whitespace-nowrap ring-1 ring-inset">
                        {t(badge.label)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(resale)}
                        className="whitespace-nowrap rounded-lg bg-hairline-1 px-3 py-1.5 text-xs font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
                      >
                        {t("Consulter")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} onChange={setPage} />

      <DetailDialog
        open={selected !== null}
        title={selected ? t("Revente du billet {value}", { value: selected.ticket_reference ?? "" }) : ""}
        subtitle={
          selected ? [selected.event_name, selected.ticket_category_name].filter(Boolean).join(" · ") : undefined
        }
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <>
            <DetailSection title={t("Statut")}>
              <span
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${resaleStatusBadge[selected.status].className}`}
              >
                {t(resaleStatusBadge[selected.status].label)}
              </span>
              <p className="mt-2 text-ink-4">
                {t("Mis en vente le {value}", { value: dateTimeFormatter.format(new Date(selected.listed_at)) })}
              </p>
              {selected.sold_at ? (
                <p className="text-ink-4">
                  {t("Vendu le {value}", { value: dateTimeFormatter.format(new Date(selected.sold_at)) })}
                </p>
              ) : null}
              {selected.status === "RESERVED" && selected.reservation_expires_at ? (
                <p className="text-ink-4">
                  {t("Paiement en cours, réservation jusqu'au {value}", {
                    value: dateTimeFormatter.format(new Date(selected.reservation_expires_at)),
                  })}
                </p>
              ) : null}
            </DetailSection>
            <DetailSection title={t("Prix")}>
              <p className="font-medium text-ink-1">{currency.format(Number(selected.resale_price))}</p>
              {selected.face_value !== null ? (
                <p className="text-ink-4">
                  {t("Valeur faciale : {value}", { value: currency.format(selected.face_value) })}
                </p>
              ) : null}
            </DetailSection>
            <DetailSection title={t("Vendeur")}>
              <Account account={selected.seller} />
            </DetailSection>
            <DetailSection title={t("Acheteur")}>
              <Account account={selected.buyer} />
            </DetailSection>
          </>
        ) : null}
      </DetailDialog>
    </div>
  );
}
