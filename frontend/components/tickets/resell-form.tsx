"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPublicSettings, readBoundedNumber } from "@/lib/api/platform-settings";
import { requestResale } from "@/lib/api/tickets";
import { ApiError } from "@/lib/api/http-error";
import type { TicketDetail } from "@/lib/constants/ticket-detail";
import { euros } from "@/lib/format/money";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

interface ResaleSettings {
  isLoaded: boolean;
  sellerRefundPercent: number | null;
  reservationMinutes: number | null;
}

/** Part remboursée au vendeur et durée de réservation, réglées par l'admin ; null si illisibles. */
function useResaleSettings(): ResaleSettings {
  const [resaleSettings, setResaleSettings] = useState<ResaleSettings>({
    isLoaded: false,
    sellerRefundPercent: null,
    reservationMinutes: null,
  });
  useEffect(() => {
    let isMounted = true;
    loadPublicSettings().then((publicSettings) => {
      if (!isMounted) return;
      setResaleSettings({
        isLoaded: true,
        sellerRefundPercent: readBoundedNumber(publicSettings?.resale_seller_refund_percent, 0, 100),
        reservationMinutes: readBoundedNumber(publicSettings?.resale_reservation_minutes, 1, 1440),
      });
    });
    return () => {
      isMounted = false;
    };
  }, []);
  return resaleSettings;
}

/** Même arrondi que la passerelle : au centime inférieur. */
function sellerRefundFor(resalePrice: number, sellerRefundPercent: number): number {
  return Math.floor((Math.round(resalePrice * 100) * sellerRefundPercent) / 100) / 100;
}

export function ResellForm({ ticket }: { ticket: TicketDetail }) {
  const [listed, setListed] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isLoaded, sellerRefundPercent, reservationMinutes } = useResaleSettings();

  // Le nouvel acheteur paie toujours le prix initial ; seul le remboursement du vendeur est réduit.
  const resalePrice = ticket.unitPriceTtc;
  const sellerRefund = sellerRefundPercent === null ? null : sellerRefundFor(resalePrice, sellerRefundPercent);
  const retainedAmount = sellerRefund === null ? null : Math.round((resalePrice - sellerRefund) * 100) / 100;

  if (listed) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-2xl">
          ✓
        </div>
        <h2 className="text-lg font-bold text-ink-1">{t("Billet mis en revente")}</h2>
        <p className="mt-1 text-sm text-ink-4">
          {reservationMinutes === null
            ? t("Il apparaît maintenant sur la marketplace.")
            : t("Il apparaît maintenant sur la marketplace, réservé {minutes} minutes à chaque acheteur intéressé.", {
                minutes: reservationMinutes,
              })}
        </p>
        {sellerRefund !== null ? (
          <p className="mt-3 text-sm font-medium text-ink-2">
            {t("Une fois vendu, vous recevrez {amount} sur votre moyen de paiement d'origine.", {
              amount: euros.format(sellerRefund),
            })}
          </p>
        ) : null}
        <Link
          href="/revente"
          className="mt-4 inline-flex rounded-full bg-hairline-1 px-4 py-2 text-sm font-medium text-ink-2 ring-1 ring-inset ring-hairline-2 transition-colors hover:bg-hairline-2"
        >
          {t("Voir la marketplace →")}
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!rulesAccepted || sellerRefund === null) return;

    setSubmitting(true);
    setError(null);
    try {
      await requestResale(ticket.id);
      setListed(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Impossible de mettre ce billet en revente."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={cardClass("p-6")}>
      <h2 className="text-base font-bold text-ink-1">{t("Mettre ce billet en revente")}</h2>
      <p className="mt-1 text-sm text-ink-5">
        {ticket.eventName} — {ticket.categoryName}
      </p>

      {!isLoaded ? (
        <p className="mt-5 text-sm text-ink-5">{t("Chargement des conditions de revente…")}</p>
      ) : sellerRefund === null || sellerRefundPercent === null || retainedAmount === null ? (
        <p className="mt-5 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-sm text-red-300">
          {t("Les conditions de revente sont momentanément indisponibles. Veuillez réessayer dans quelques instants.")}
        </p>
      ) : (
        <>
          <dl className="mt-5 overflow-hidden rounded-xl border border-hairline-2">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-sm text-ink-4">{t("Prix payé par le nouvel acheteur")}</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink-1">{euros.format(resalePrice)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-hairline-2 px-4 py-3">
              <dt className="text-sm text-ink-4">
                {t("Part conservée par BilleTix ({percent} %)", { percent: 100 - sellerRefundPercent })}
              </dt>
              <dd className="text-sm font-semibold tabular-nums text-ink-3">− {euros.format(retainedAmount)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-hairline-2 bg-emerald-500/10 px-4 py-3.5">
              <dt className="text-sm font-semibold text-ink-1">{t("Vous recevrez une fois le billet vendu")}</dt>
              <dd className="text-lg font-bold tabular-nums text-emerald-400">{euros.format(sellerRefund)}</dd>
            </div>
          </dl>

          <div className="mt-5">
            <p className="text-sm font-semibold text-ink-1">{t("Règles de la revente")}</p>
            <ul className="mt-2 flex flex-col gap-2 text-sm text-ink-4">
              <li className="flex gap-2">
                <span aria-hidden="true">💶</span>
                {t("Votre billet est proposé à son prix initial : le nouvel acheteur paie {price}, ni plus ni moins.", {
                  price: euros.format(resalePrice),
                })}
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">↩️</span>
                {t(
                  "Une fois le billet vendu, {percent} % de ce prix vous sont remboursés sur votre moyen de paiement d'origine. BilleTix conserve le reste pour limiter les reventes.",
                  { percent: sellerRefundPercent },
                )}
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">🔒</span>
                {t(
                  "Tant qu'il est en vente, votre billet ne peut pas être scanné. Vous pouvez retirer l'annonce à tout moment.",
                )}
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">🎟️</span>
                {t("Une fois vendu, le billet est transféré au nouvel acheteur avec un nouveau QR code.")}
              </li>
            </ul>
            <p className="mt-2 text-xs text-ink-5">
              {t("Ces règles figurent dans nos")}{" "}
              <Link href="/cgu#5-revente" target="_blank" className="text-link hover:text-link-hover">
                {t("conditions générales d'utilisation")}
              </Link>
              .
            </p>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-hairline-2 bg-hairline-1 px-4 py-3">
            <input
              type="checkbox"
              checked={rulesAccepted}
              onChange={(event) => setRulesAccepted(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
            />
            <span className="text-sm text-ink-2">
              {t("J'ai compris que je recevrai {amount} une fois mon billet vendu, et j'accepte ces règles.", {
                amount: euros.format(sellerRefund),
              })}
            </span>
          </label>
        </>
      )}

      {error ? (
        <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-300">{error}</p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || !rulesAccepted || sellerRefund === null}
        className={buttonClass(
          "primary",
          "mt-5 w-full rounded-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-40",
        )}
      >
        {submitting ? t("Mise en revente…") : t("Confirmer la mise en revente")}
      </button>
    </form>
  );
}
