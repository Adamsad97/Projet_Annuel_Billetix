"use client";

// Détail d'un reversement câblé sur GET /admin/payouts/:id.

import { use, useEffect, useState } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { payoutStatusBadge } from "@/components/admin/payout-row";
import { ActionDialog, type ActionDialogState } from "@/components/ui/action-dialog";
import {
  approveEarlyPayout,
  blockPayout,
  getPayout,
  processPayout,
  unblockPayout,
  type ApiPayoutDetail,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/http-error";
import { euros as currency } from "@/lib/format/money";
import { longDate as dateFormatter } from "@/lib/format/dates";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { MutedMessage } from "@/components/ui/muted-message";
import { cardClass } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n/translate";

export default function AdminPayoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [payout, setPayout] = useState<ApiPayoutDetail | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<ActionDialogState | null>(null);

  function load() {
    getPayout(id)
      .then(setPayout)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) {
          setPayout(null);
        } else {
          setError(err instanceof ApiError ? err.message : t("Impossible de charger ce reversement."));
        }
      });
  }

  useEffect(load, [id]);

  function handleBlock() {
    if (!payout) return;
    setDialog({
      title: t("Bloquer ce reversement ?"),
      message: t("Le versement ne sera pas déclenché tant que le blocage n'est pas levé."),
      confirmLabel: t("Bloquer"),
      danger: true,
      showReason: true,
      reasonRequired: true,
      reasonPlaceholder: t("Motif du blocage…"),
      onConfirm: async (reason) => {
        setBusy(true);
        try {
          await blockPayout(payout.id, reason!);
          load();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : t("Impossible de bloquer ce reversement."));
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleUnblock() {
    if (!payout) return;
    setDialog({
      title: t("Débloquer ce reversement ?"),
      message: t("Il reprendra son cours normal."),
      confirmLabel: t("Débloquer"),
      onConfirm: async () => {
        setBusy(true);
        try {
          await unblockPayout(payout.id);
          load();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : t("Impossible de débloquer ce reversement."));
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleProcess() {
    if (!payout) return;
    setDialog({
      title: t("Déclencher le virement maintenant ?"),
      message:
        payout.payout_method === "BANK_TRANSFER"
          ? t(
              "Le reversement passe « À virer » immédiatement, sans attendre le passage automatique quotidien. Il reste à émettre le virement depuis la liste des reversements.",
            )
          : t("Le versement Stripe est initié immédiatement, sans attendre le passage automatique quotidien."),
      confirmLabel: t("Déclencher"),
      onConfirm: async () => {
        setBusy(true);
        try {
          await processPayout(payout.id);
          load();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : t("Impossible de déclencher ce virement."));
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleApproveEarly() {
    if (!payout) return;
    setDialog({
      title: t("Approuver la demande de reversement anticipé ?"),
      message: t("{organizer_name} sera versé sans attendre l'échéance normale.", {
        organizer_name: payout.organizer_name,
      }),
      confirmLabel: t("Approuver"),
      onConfirm: async () => {
        setBusy(true);
        try {
          await approveEarlyPayout(payout.id);
          load();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : t("Impossible d'approuver cette demande."));
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return (
    <AdminShell active="/admin/reversements">
      <BackLink href="/admin/reversements">{t("Reversements")}</BackLink>

      {error ? <Alert className="mb-6">{error}</Alert> : null}

      {payout === undefined ? (
        <MutedMessage />
      ) : payout === null ? (
        <div className={cardClass("p-8 text-center")}>
          <div className="mb-3 text-4xl">💸</div>
          <h1 className="text-lg font-bold text-ink-1">{t("Reversement introuvable")}</h1>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink-1">
                {payout.event_name} — {payout.organizer_name}
              </h1>
              <p className="text-sm text-ink-5">
                {t("{organizer_email} · Prévu le {value}", {
                  organizer_email: payout.organizer_email,
                  value: dateFormatter.format(new Date(payout.scheduled_at)),
                })}
              </p>
              <Badge tone={payoutStatusBadge[payout.status].className} className="mt-2 inline-block">
                {t(payoutStatusBadge[payout.status].label)}
              </Badge>
              {payout.requested_early_at && !payout.early_request_approved_by ? (
                <span className="ml-2 inline-block rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-400 ring-1 ring-inset ring-sky-500/30">
                  {t("Demande de reversement anticipé en attente")}
                </span>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-ink-4">{t("Net à verser")}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-ink-1 sm:text-4xl">
                {currency.format(payout.net_amount)}
              </p>
            </div>
          </div>

          <div className={cardClass("p-5")}>
            <h2 className="mb-3 text-sm font-semibold text-ink-2">{t("Détail du calcul")}</h2>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-ink-4">{t("Montant brut")}</span>
                <span className="text-ink-3">{currency.format(payout.gross_amount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-4">{t("Commission plateforme")}</span>
                <span className="text-amber-400">− {currency.format(payout.commission_amount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-4">{t("Frais de paiement")}</span>
                <span className="text-amber-400">− {currency.format(payout.payment_fees_amount)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-hairline-2 pt-2">
                <span className="font-bold text-ink-1">{t("Net à verser")}</span>
                <span className="font-bold text-ink-1">{currency.format(payout.net_amount)}</span>
              </div>
            </div>

            <div className="mt-4 border-t border-hairline-2 pt-4">
              <p className="text-xs uppercase tracking-wide text-ink-5">{t("Moyen de reversement")}</p>
              <p className="text-sm text-ink-3">
                {payout.payout_method === "STRIPE" ? "Stripe Connect" : t("Virement sur l'IBAN de l'organisateur")}
              </p>
              {payout.bank_owner_name ? (
                <p className="mt-1 font-mono text-xs text-ink-5">
                  {payout.bank_owner_name}
                  {payout.iban_masked ? ` · ${payout.iban_masked}` : ""}
                </p>
              ) : null}
            </div>

            {payout.bank_transfer_reference ? (
              <div className="mt-4 border-t border-hairline-2 pt-4">
                <p className="text-xs uppercase tracking-wide text-ink-5">{t("Référence du virement bancaire")}</p>
                <p className="font-mono text-sm text-ink-3">{payout.bank_transfer_reference}</p>
              </div>
            ) : null}

            {payout.stripe_transfer_id ? (
              <div className="mt-4 border-t border-hairline-2 pt-4">
                <p className="text-xs uppercase tracking-wide text-ink-5">{t("Référence virement Stripe")}</p>
                <p className="font-mono text-sm text-ink-3">{payout.stripe_transfer_id}</p>
              </div>
            ) : null}

            {payout.blocked_reason ? (
              <p className="mt-4 border-t border-hairline-2 pt-4 text-sm text-red-300">
                {t("Motif du blocage : {blocked_reason}", { blocked_reason: payout.blocked_reason })}
              </p>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {payout.requested_early_at && !payout.early_request_approved_by ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleApproveEarly}
                className="rounded-full bg-emerald-500/15 px-5 py-2.5 text-sm font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {t("✓ Approuver l'anticipation")}
              </button>
            ) : null}
            {payout.status === "PENDING" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleProcess}
                  className="rounded-full bg-hairline-1 px-5 py-2.5 text-sm font-medium text-ink-3 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2 disabled:opacity-50"
                >
                  {payout.payout_method === "BANK_TRANSFER"
                    ? t("Préparer le virement maintenant")
                    : t("Déclencher le virement maintenant")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBlock}
                  className="rounded-full bg-red-500/15 px-5 py-2.5 text-sm font-medium text-red-300 ring-1 ring-inset ring-red-500/30 transition-colors hover:bg-red-500/25 disabled:opacity-50"
                >
                  {t("Bloquer")}
                </button>
              </>
            ) : payout.status === "BLOCKED" ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleUnblock}
                className="rounded-full bg-emerald-500/15 px-5 py-2.5 text-sm font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {t("Débloquer")}
              </button>
            ) : null}
          </div>
        </>
      )}

      <ActionDialog state={dialog} onClose={() => setDialog(null)} />
    </AdminShell>
  );
}
