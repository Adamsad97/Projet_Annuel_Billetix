"use client";

// Billets offerts réels : résumé en liste, détail à la demande ; l'admin peut annuler un transfert ou traiter la demande.

import { useEffect, useState } from "react";
import { FilterPills } from "@/components/admin/filter-pills";
import { SearchInput } from "@/components/admin/search-input";
import { ActionDialog, type ActionDialogState } from "@/components/ui/action-dialog";
import { DetailDialog, DetailSection } from "@/components/ui/detail-dialog";
import {
  listTicketTransfers,
  listTransferRevertRequests,
  rejectTransferRevert,
  revertTicketTransfer,
  type ApiTicketTransfer,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { describeDevice, formatIp } from "@/lib/format/device";
import { dateTime as dateTimeFormatter } from "@/lib/format/dates";
import { cardClass } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { t, msg } from "@/lib/i18n/translate";
import { usePageSize } from "@/lib/pagination/use-pagination";

const views = [
  { id: "all", label: msg("Tous les transferts") },
  { id: "pending", label: msg("Demandes d'annulation") },
];
const sourceLabel = { PHONE: msg("sur appel"), PLATFORM: msg("sur demande en ligne") } as const;
const badgeBase = "whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset";

function StatusBadge({ transfer }: { transfer: ApiTicketTransfer }) {
  if (transfer.status === "REVERTED") {
    return (
      <span className={`${badgeBase} bg-success/10 text-success ring-success/30`}>{t("Annulé — billet rendu")}</span>
    );
  }
  if (transfer.pending_revert_request) {
    return (
      <span className={`${badgeBase} bg-warning/10 text-warning ring-warning/30`}>{t("Annulation demandée")}</span>
    );
  }
  return <span className={`${badgeBase} bg-hairline-1 text-ink-4 ring-hairline-2`}>{t("Actif")}</span>;
}

export function TransfersExplorer() {
  // Éléments par page réglés par l'admin (list_page_size).
  const pageSize = usePageSize();
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [transfers, setTransfers] = useState<ApiTicketTransfer[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<ActionDialogState | null>(null);
  const [selected, setSelected] = useState<ApiTicketTransfer | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  // Recherche différée (300ms) pour éviter une requête à chaque frappe.
  useEffect(() => {
    const timeout = setTimeout(() => {
      const load =
        view === "pending"
          ? listTransferRevertRequests({ status: "PENDING", page, limit: pageSize }).then((result) => ({
              data: result.data
                .filter((request) => request.transfer)
                .map((request) => ({ ...request.transfer!, pending_revert_request: request })),
              total: result.total,
            }))
          : listTicketTransfers({ q: search || undefined, page, limit: pageSize });
      load
        .then((result) => {
          setTransfers(result.data);
          setTotal(result.total);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : t("Impossible de charger les transferts.")));
    }, 300);
    return () => clearTimeout(timeout);
  }, [view, search, page, version, pageSize]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      setVersion((current) => current + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("L'action a échoué, veuillez réessayer."));
    } finally {
      setBusy(false);
    }
  }

  function askRevert(transfer: ApiTicketTransfer) {
    const request = transfer.pending_revert_request;
    setSelected(null);
    setDialog({
      title: request ? t("Accepter la demande d'annulation ?") : t("Annuler ce transfert ?"),
      message:
        t("Le billet {ticket_reference} sera rendu à {from_first_name} {from_last_name} ", {
          ticket_reference: transfer.ticket_reference,
          from_first_name: transfer.from_first_name,
          from_last_name: transfer.from_last_name,
        }) +
        t("({from_email}), au nom de {from_holder_first_name} {from_holder_last_name}. ", {
          from_email: transfer.from_email,
          from_holder_first_name: transfer.from_holder_first_name,
          from_holder_last_name: transfer.from_holder_last_name,
        }) +
        t("{to_email} le perdra et son QR code ne sera plus valable. Les deux seront prévenus par email.", {
          to_email: transfer.to_email,
        }),
      confirmLabel: request ? t("Accepter et rendre le billet") : t("Annuler le transfert"),
      danger: true,
      // Accepter une demande (en ligne ou par téléphone) ne demande aucune
      // saisie : l'admin, la date et l'origine sont tracés automatiquement.
      onConfirm: () =>
        run(
          () =>
            revertTicketTransfer(transfer.id, {
              source: request ? "PLATFORM" : "PHONE",
              request_id: request?.id,
            }),
          t("Transfert {ticket_reference} annulé : billet rendu à {from_email}.", {
            ticket_reference: transfer.ticket_reference,
            from_email: transfer.from_email,
          }),
        ),
    });
  }

  function askReject(transfer: ApiTicketTransfer) {
    const request = transfer.pending_revert_request;
    if (!request) return;
    setSelected(null);
    setDialog({
      title: t("Refuser la demande d'annulation ?"),
      message: t("Le billet {ticket_reference} restera chez {to_email}. Le motif sera transmis à {from_email}.", {
        ticket_reference: transfer.ticket_reference,
        to_email: transfer.to_email,
        from_email: transfer.from_email,
      }),
      confirmLabel: t("Refuser la demande"),
      showReason: true,
      reasonRequired: true,
      reasonPlaceholder: t("Motif du refus (transmis à l'expéditeur)…"),
      onConfirm: (reason) =>
        run(
          () => rejectTransferRevert(request.id, reason ?? ""),
          t("Demande sur {ticket_reference} refusée.", { ticket_reference: transfer.ticket_reference }),
        ),
    });
  }

  const request = selected?.pending_revert_request ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          options={views}
          active={view}
          onChange={(value) => {
            setView(value);
            setPage(1);
          }}
        />
        {view === "all" ? (
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={t("Référence, email ou événement…")}
          />
        ) : null}
      </div>
      <p className="text-sm text-ink-5">
        {total}{" "}
        {view === "pending"
          ? total > 1
            ? t("demandes en attente")
            : t("demande en attente")
          : `transfert${total > 1 ? "s" : ""}`}
      </p>

      {notice ? (
        <p className="rounded-xl bg-success/10 px-4 py-2.5 text-sm text-success ring-1 ring-inset ring-success/30">
          {notice}
        </p>
      ) : null}
      {error && transfers !== null ? (
        <p className="rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger ring-1 ring-inset ring-danger/30">
          {error}
        </p>
      ) : null}

      <div className={cardClass("overflow-x-auto")}>
        {transfers === null ? (
          <p className="px-5 py-4 text-sm text-ink-5">{error ?? t("Chargement…")}</p>
        ) : transfers.length === 0 ? (
          <p className="px-5 py-4 text-sm text-ink-5">
            {view === "pending" ? t("Aucune demande en attente.") : t("Aucun transfert.")}
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline-1 text-xs uppercase tracking-wide text-ink-5">
              <tr>
                <th className="px-5 py-3 font-semibold">{t("Date")}</th>
                <th className="px-5 py-3 font-semibold">{t("Billet")}</th>
                <th className="px-5 py-3 font-semibold">{t("Événement")}</th>
                <th className="px-5 py-3 font-semibold">{t("Statut")}</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {transfers.map((transfer) => (
                <tr key={transfer.id} className="border-b border-hairline-1 last:border-b-0">
                  <td className="whitespace-nowrap px-5 py-3 text-ink-3">
                    {dateTimeFormatter.format(new Date(transfer.created_at))}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-ink-1">{transfer.ticket_reference}</td>
                  <td className="px-5 py-3 text-ink-3">{transfer.event_name}</td>
                  <td className="px-5 py-3">
                    <StatusBadge transfer={transfer} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(transfer)}
                      className="whitespace-nowrap rounded-lg bg-hairline-1 px-3 py-1.5 text-xs font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
                    >
                      {t("Consulter")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination page={page} pageCount={pageCount} onChange={setPage} />

      <DetailDialog
        open={selected !== null}
        title={
          selected ? t("Transfert du billet {ticket_reference}", { ticket_reference: selected.ticket_reference }) : ""
        }
        subtitle={selected ? `${selected.event_name} · ${selected.ticket_category_name}` : undefined}
        onClose={() => setSelected(null)}
        footer={
          selected && selected.status !== "REVERTED" ? (
            <>
              {request ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => askReject(selected)}
                  className="rounded-full border border-hairline-3 px-4 py-2 text-sm font-medium text-ink-3 transition-colors hover:border-hairline-5 hover:text-ink-1 disabled:opacity-50"
                >
                  {t("Refuser la demande")}
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => askRevert(selected)}
                className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {request ? t("Accepter et rendre le billet") : t("Annuler le transfert")}
              </button>
            </>
          ) : null
        }
      >
        {selected ? (
          <>
            <DetailSection title={t("Statut")}>
              <StatusBadge transfer={selected} />
              <p className="mt-2 text-ink-4">
                {t("Offert le {value}", { value: dateTimeFormatter.format(new Date(selected.created_at)) })}
              </p>
            </DetailSection>
            <DetailSection title={t("Expéditeur")}>
              <p className="text-ink-1">
                {selected.from_first_name} {selected.from_last_name}
              </p>
              <p className="text-ink-5">{selected.from_email}</p>
            </DetailSection>
            <DetailSection title={t("Bénéficiaire")}>
              <p className="text-ink-1">{selected.to_email}</p>
            </DetailSection>
            <DetailSection title={t("Titulaire du billet")}>
              <p>
                {selected.from_holder_first_name} {selected.from_holder_last_name} →{" "}
                <span className="font-medium text-ink-1">
                  {selected.to_holder_first_name} {selected.to_holder_last_name}
                </span>
              </p>
            </DetailSection>
            <DetailSection title={t("Contexte du transfert")}>
              <p className="text-ink-4">
                {t("Appareil : {describeDevice}", { describeDevice: describeDevice(selected.user_agent) })}
              </p>
              {/* IP renvoyée au super admin uniquement (donnée personnelle). */}
              {selected.ip_address !== undefined ? (
                <p className="text-ink-4">{t("Adresse IP : {ip}", { ip: formatIp(selected.ip_address) })}</p>
              ) : null}
            </DetailSection>
            {request ? (
              <DetailSection title={t("Demande d'annulation de l'expéditeur")}>
                <p className="text-ink-4">
                  {t("Le {value}", { value: dateTimeFormatter.format(new Date(request.created_at)) })}
                </p>
                <p className="mt-1 text-ink-1">« {request.reason} »</p>
              </DetailSection>
            ) : null}
            {selected.status === "REVERTED" ? (
              <DetailSection title={t("Annulation")}>
                <p className="text-ink-4">
                  {selected.reverted_at
                    ? t("Le {value}", { value: dateTimeFormatter.format(new Date(selected.reverted_at)) })
                    : null}
                  {selected.revert_source ? ` · ${sourceLabel[selected.revert_source]}` : null}
                </p>
                <p className="text-ink-4">{t("Par {value}", { value: selected.reverted_by_email ?? "—" })}</p>
                {selected.revert_reason ? <p className="mt-1 text-ink-1">« {selected.revert_reason} »</p> : null}
              </DetailSection>
            ) : null}
          </>
        ) : null}
      </DetailDialog>

      <ActionDialog state={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}
