"use client";

import { QrPlaceholder } from "@/components/tickets/qr-placeholder";
import { TicketQrReveal } from "@/components/tickets/ticket-qr-reveal";
import type { TicketDetail } from "@/lib/constants/ticket-detail";
import { t } from "@/lib/i18n/translate";

export function TicketVisual({ ticket }: { ticket: TicketDetail }) {
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-blue-500/40 bg-card">
      {/* Texte blanc fixe sur le bandeau de couleur de marque. */}
      <div className={`flex items-center justify-between ${ticket.band} px-6 py-4`}>
        <span className="text-lg font-extrabold tracking-tight text-white">BilleTix</span>
        <span className="text-xs text-white/80">#{ticket.reference}</span>
      </div>

      <div className="flex flex-col gap-1 px-6 py-5">
        <span className="text-2xl">{ticket.emoji}</span>
        <h1 className="text-xl font-bold text-ink-1">{ticket.eventName}</h1>
        <p className="text-sm font-medium text-accent">{ticket.categoryName}</p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-dashed border-hairline-2 px-6 py-5 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-5">{t("Date")}</p>
          <p className="font-semibold text-ink-1">{ticket.dateLabel}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-5">{t("Heure")}</p>
          <p className="font-semibold text-ink-1">{ticket.timeLabel}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-5">{t("Lieu")}</p>
          <p className="font-semibold text-ink-1">{ticket.venueName}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-5">{t("Adresse")}</p>
          <p className="font-semibold text-ink-1">
            {ticket.address}, {ticket.city}
          </p>
        </div>
      </div>

      <div className="border-t border-dashed border-hairline-2 bg-card px-6 py-4">
        <p className="text-xs uppercase tracking-wide text-ink-5">{t("Porteur du billet")}</p>
        <p className="font-bold text-ink-1">{ticket.holderName}</p>
      </div>

      <div className="flex flex-col items-center gap-3 border-t border-dashed border-hairline-2 px-6 py-6">
        {ticket.status === "valid" && ticket.id ? (
          // Billet réel utilisable : QR masqué, demandé à l'API au clic.
          <TicketQrReveal ticketId={ticket.id} holderName={ticket.holderName} />
        ) : ticket.status === "valid" ? (
          <div className="w-40">
            <QrPlaceholder seed={ticket.reference} />
          </div>
        ) : null}
        {ticket.status === "used" ? (
          // Bandeau bien visible : le titulaire voit d'un coup d'œil que son entrée est passée.
          <div
            role="status"
            className="flex w-full items-center gap-4 rounded-xl bg-emerald-500/15 px-5 py-4 ring-2 ring-inset ring-emerald-500/50"
          >
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="h-6 w-6">
                <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="text-left">
              <p className="text-lg font-bold text-emerald-500">{t("Entrée validée")}</p>
              <p className="text-sm font-medium text-ink-2">{t("Ce billet a déjà été scanné")}</p>
            </div>
          </div>
        ) : (
          <p className="text-center text-xs uppercase tracking-wide text-ink-5">
            {ticket.status === "valid"
              ? t("Présentez ce code à l'entrée · usage unique")
              : ticket.status === "for_resale"
                ? t("Ce billet est en cours de revente")
                : t("Ce billet a été annulé ou remboursé")}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between bg-hairline-1 px-6 py-3">
        <span className="text-sm font-medium text-ink-4">{ticket.categoryName}</span>
        <span className="text-lg font-bold text-ink-1">{ticket.priceLabel}</span>
      </div>
    </div>
  );
}
