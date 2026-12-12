"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPublicSettings, readBoundedNumber } from "@/lib/api/platform-settings";
import { requestResale } from "@/lib/api/tickets";
import { ApiError } from "@/lib/api/http-error";
import type { TicketDetail } from "@/lib/constants/ticket-detail";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { t } from "@/lib/i18n/translate";

interface ResaleSettings {
  sellerRefundPercent: number | null;
  reservationMinutes: number | null;
}

/** Part remboursée au vendeur et durée de réservation, réglées par l'admin ; null tant qu'inconnues. */
function useResaleSettings(): ResaleSettings {
  const [resaleSettings, setResaleSettings] = useState<ResaleSettings>({
    sellerRefundPercent: null,
    reservationMinutes: null,
  });
  useEffect(() => {
    let isMounted = true;
    loadPublicSettings().then((publicSettings) => {
      if (!isMounted) return;
      setResaleSettings({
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
  const [price, setPrice] = useState(ticket.unitPriceTtc.toFixed(2));
  const [listed, setListed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { sellerRefundPercent, reservationMinutes } = useResaleSettings();
  const typedPrice = Number(price);
  const isPriceValid = Number.isFinite(typedPrice) && typedPrice > 0 && typedPrice <= ticket.unitPriceTtc;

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
    const resalePrice = Number(price);
    if (!Number.isFinite(resalePrice) || resalePrice <= 0 || resalePrice > ticket.unitPriceTtc) {
      setError(
        t("Le prix doit être compris entre 0,01 € et {value} € (valeur faciale).", {
          value: ticket.unitPriceTtc.toFixed(2),
        }),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await requestResale(ticket.id, ticket.orderId, resalePrice);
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

      <label className="mt-5 flex flex-col gap-1.5">
        <span className="text-sm font-medium text-accent/80">{t("Prix de revente")}</span>
        <div className="flex items-center gap-2 rounded-xl border border-hairline-2 bg-hairline-1 px-4 py-3">
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={ticket.unitPriceTtc}
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="w-full bg-transparent text-lg font-bold text-ink-1 focus:outline-none"
          />
          <span className="text-sm text-ink-5">€</span>
        </div>
      </label>
      <p className="mt-2 text-xs text-ink-5">
        {t("🛡️ Prix plafonné à la valeur faciale ({value} €) — la revente à profit n'est pas autorisée sur BilleTix.", {
          value: ticket.unitPriceTtc.toFixed(2),
        })}
      </p>

      {sellerRefundPercent !== null && sellerRefundPercent < 100 ? (
        <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-ink-3">{t("Vous serez remboursé de")}</span>
            <span className="text-lg font-bold tabular-nums text-ink-1">
              {isPriceValid ? `${sellerRefundFor(typedPrice, sellerRefundPercent).toFixed(2)} €` : "—"}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-5">
            {t(
              "Seuls {percent} % du prix de revente vous sont remboursés une fois le billet vendu : BilleTix conserve le reste pour limiter les reventes.",
              { percent: sellerRefundPercent },
            )}{" "}
            <Link href="/cgu#5-revente" className="text-link hover:text-link-hover">
              {t("En savoir plus")}
            </Link>
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-300">{error}</p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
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
