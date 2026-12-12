"use client";

// Détail d'une commande ; le segment [reference] reçoit en réalité l'id (UUID) de la commande.

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Elements } from "@stripe/react-stripe-js";
import { PageShell } from "@/components/layout/page-shell";
import { PostponementRefund } from "@/components/profile/postponement-refund";
import { CreditNotes } from "@/components/profile/credit-notes";
import { OrderDispute } from "@/components/profile/order-dispute";
import { StripePaymentForm } from "@/components/checkout/stripe-payment-form";
import { downloadInvoice, getOrder, resendTickets, type ApiOrder, type ApiOrderItem } from "@/lib/api/orders";
import { getTicketsByOrder, type ApiTicket } from "@/lib/api/tickets";
import { createPaymentIntent } from "@/lib/api/payments";
import { getStripe } from "@/lib/stripe/client";
import { orderStatusBadge } from "@/lib/constants/profile";
import { apiOrderItemsToLines, orderStatusFor, paymentMethodLabel } from "@/lib/mappers/profile-mappers";
import { ApiError } from "@/lib/api/http-error";
import { euros as currency } from "@/lib/format/money";
import { longDate as dateFormatter } from "@/lib/format/dates";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { MutedMessage } from "@/components/ui/muted-message";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n/translate";
import { Pagination } from "@/components/ui/pagination";
import { useClientPagination } from "@/lib/pagination/use-pagination";

export default function OrderDetailPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: orderId } = use(params);
  const [invoiceDownloading, setInvoiceDownloading] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [order, setOrder] = useState<ApiOrder | null | undefined>(undefined);
  const [items, setItems] = useState<ApiOrderItem[]>([]);
  const [tickets, setTickets] = useState<ApiTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  // Pages de la taille réglée par l'admin (list_page_size).
  const ticketPages = useClientPagination(tickets);
  const [error, setError] = useState<string | null>(null);
  // Remboursement demandé après le report de l'événement (message conservé après rechargement).
  const [postponementRefunded, setPostponementRefunded] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [resendError, setResendError] = useState<string | null>(null);
  // Reprise du paiement d'une commande en attente via un nouveau PaymentIntent, revalidé côté serveur.
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Juste après paiement, les billets peuvent arriver un peu après : on relit jusqu'à les obtenir.
    async function loadTickets(status: string) {
      const shouldHaveTickets = status === "CONFIRMED" || status === "TICKETS_SENT";
      const maxAttempts = shouldHaveTickets ? 5 : 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const orderTickets = await getTicketsByOrder(orderId).catch(() => []);
        if (cancelled) return;
        if (orderTickets.length > 0 || attempt === maxAttempts) {
          setTickets(orderTickets);
          setTicketsLoading(false);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    getOrder(orderId)
      .then((result) => {
        if (cancelled) return;
        setOrder(result.order);
        setItems(result.items);
        loadTickets(result.order.status);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setOrder(null);
        } else {
          setError(err instanceof ApiError ? err.message : t("Impossible de charger cette commande."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const badge = order ? orderStatusBadge[orderStatusFor(order.status)] : null;
  const lines = apiOrderItemsToLines(items);
  // Renvoi utile seulement s'il reste un billet utilisable et toujours détenu (ni scanné, ni annulé, ni offert, ni revendu).
  const hasUsableTicket = tickets.some(
    (ticket) => (ticket.status === "GENERATED" || ticket.status === "SENT") && !ticket.transferred && !ticket.resold,
  );
  const canResend = (order?.status === "CONFIRMED" || order?.status === "TICKETS_SENT") && hasUsableTicket;
  const canResume = order?.status === "PENDING_PAYMENT";

  async function handleResume() {
    if (!order) return;
    setResumeLoading(true);
    setResumeError(null);
    try {
      const intent = await createPaymentIntent(order.id);
      if (intent.client_secret) {
        setClientSecret(intent.client_secret);
      } else {
        setResumeError(
          t("Ce moyen de paiement n'est pas encore disponible — seule la carte bancaire est câblée pour l'instant."),
        );
      }
    } catch (err) {
      // 409 « déjà payée » : on recharge l'état réel plutôt qu'afficher une erreur.
      if (err instanceof ApiError && err.status === 409) {
        getOrder(orderId).then((result) => setOrder(result.order));
      } else {
        setResumeError(
          err instanceof ApiError ? err.message : t("Impossible de reprendre le paiement, veuillez réessayer."),
        );
      }
    } finally {
      setResumeLoading(false);
    }
  }

  async function handleResend() {
    if (!order) return;
    setResendState("loading");
    setResendError(null);
    try {
      await resendTickets(order.id);
      setResendState("sent");
    } catch (err) {
      setResendState("error");
      setResendError(
        err instanceof ApiError ? err.message : t("Impossible de renvoyer les billets, veuillez réessayer."),
      );
    }
  }

  return (
    <PageShell width="lg">
      <BackLink href="/profil">{t("Profil")}</BackLink>

      {order === undefined ? (
        <MutedMessage />
      ) : error ? (
        <Alert centered>{error}</Alert>
      ) : order === null ? (
        <div className={cardClass("p-8 text-center")}>
          <div className="mb-3 text-4xl">📦</div>
          <h1 className="text-lg font-bold text-ink-1">{t("Page introuvable")}</h1>
          <p className="mt-2 text-sm text-ink-5">{t("Cette commande n'existe pas, ou a changé d'adresse.")}</p>
        </div>
      ) : (
        <>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-ink-1">{order.reference}</h1>
              <p className="text-sm text-ink-5">
                {t("Passée le {value}", { value: dateFormatter.format(new Date(order.created_at)) })}
              </p>
            </div>
            {badge ? (
              <Badge tone={badge.className} size="md">
                {t(badge.label)}
              </Badge>
            ) : null}
          </div>

          {postponementRefunded ? (
            <Alert tone="success" className="mb-6">
              {t(
                "Votre commande est remboursée : vos billets sont annulés. Le montant sera crédité sur votre moyen de paiement d'origine sous 5 à 10 jours ouvrés.",
              )}
            </Alert>
          ) : order.status === "CONFIRMED" || order.status === "TICKETS_SENT" ? (
            <PostponementRefund
              orderId={order.id}
              onRefunded={() => {
                setPostponementRefunded(true);
                getOrder(order.id)
                  .then((result) => setOrder(result.order))
                  .catch(() => undefined);
              }}
            />
          ) : null}

          <div className={cardClass("p-5")}>
            <h2 className="mb-3 text-sm font-semibold text-ink-2">{t("Récapitulatif")}</h2>
            {lines.map((line) => (
              <div key={line.label} className="flex items-center justify-between py-1.5 text-sm">
                <span className="text-ink-4">{t(line.label)}</span>
                <span className="text-ink-3">{currency.format(line.amount)}</span>
              </div>
            ))}
            <div className="mt-3 flex items-center justify-between border-t border-hairline-2 pt-3">
              <span className="font-bold text-ink-1">{t("Total")}</span>
              <span className="font-bold text-ink-1">{currency.format(Number(order.total_amount_ttc))}</span>
            </div>
            <p className="mt-3 text-xs text-ink-5">💳 {paymentMethodLabel(order.payment_method)}</p>
          </div>

          {canResume ? (
            <div className="mt-6 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
              {clientSecret ? (
                <Elements stripe={getStripe()} options={{ clientSecret, locale: "fr" }}>
                  <StripePaymentForm orderId={order.id} amountLabel={currency.format(Number(order.total_amount_ttc))} />
                </Elements>
              ) : (
                <>
                  <h2 className="mb-1 text-sm font-semibold text-amber-200">{t("Paiement non terminé")}</h2>
                  <p className="mb-4 text-sm text-amber-200/70">
                    {t(
                      "Cette commande n'a pas encore été réglée — vos places restent réservées le temps de finaliser le paiement.",
                    )}
                  </p>
                  {resumeError ? (
                    <p className="mb-3 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-inset ring-red-500/30">
                      {resumeError}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleResume}
                    disabled={resumeLoading}
                    className={buttonClass(
                      "primary",
                      "w-full rounded-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60",
                    )}
                  >
                    {resumeLoading ? t("Préparation du paiement…") : t("Reprendre le paiement →")}
                  </button>
                </>
              )}
            </div>
          ) : null}

          {order.invoice_url ? (
            <div className="mt-6">
              <button
                type="button"
                disabled={invoiceDownloading}
                onClick={async () => {
                  setInvoiceDownloading(true);
                  setInvoiceError(null);
                  try {
                    await downloadInvoice(order.id, order.reference);
                  } catch (err) {
                    setInvoiceError(
                      err instanceof ApiError ? err.message : t("Téléchargement impossible, veuillez réessayer."),
                    );
                  } finally {
                    setInvoiceDownloading(false);
                  }
                }}
                className={buttonClass("secondary", "w-full rounded-full py-3 text-sm disabled:opacity-60")}
              >
                {invoiceDownloading ? t("Téléchargement…") : t("📄 Télécharger la facture (PDF)")}
              </button>
              {invoiceError ? <p className="mt-2 text-center text-sm text-danger">{invoiceError}</p> : null}
            </div>
          ) : null}

          <CreditNotes orderId={order.id} refreshKey={postponementRefunded ? 1 : 0} />
          <OrderDispute
            orderId={order.id}
            canReport={
              (order.status === "CONFIRMED" || order.status === "TICKETS_SENT") && Number(order.total_amount_ttc) > 0
            }
          />

          <h2 className="mb-3 mt-6 text-sm font-semibold text-ink-2">{t("Billets inclus")}</h2>
          <div className={cardClass("overflow-hidden")}>
            {tickets.length === 0 && ticketsLoading ? (
              <p className="px-5 py-4 text-sm text-ink-5">{t("Chargement des billets…")}</p>
            ) : tickets.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-5">{t("Aucun billet pour cette commande.")}</p>
            ) : (
              ticketPages.pageItems.map((ticket) =>
                ticket.resold ? (
                  // Revendu : rattaché à la commande de l'acheteur, gardé ici en trace.
                  <div
                    key={`resold-${ticket.id}`}
                    className="flex items-center justify-between gap-4 border-b border-hairline-1 px-5 py-4 last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🔄</span>
                      <div>
                        <p className="text-sm font-bold text-ink-1">{ticket.event_name}</p>
                        <p className="text-xs text-ink-5">
                          {ticket.sold_at
                            ? t("{reference} · revendu {price} le {date}", {
                                reference: ticket.reference,
                                price: currency.format(ticket.resale_price ?? 0),
                                date: dateFormatter.format(new Date(ticket.sold_at)),
                              })
                            : t("{reference} · revendu {price}", {
                                reference: ticket.reference,
                                price: currency.format(ticket.resale_price ?? 0),
                              })}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-ink-5">{t("Revendu")}</span>
                  </div>
                ) : ticket.transferred ? (
                  // Offert à un autre compte : plus accessible depuis ce compte.
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between gap-4 border-b border-hairline-1 px-5 py-4 last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎁</span>
                      <div>
                        <p className="text-sm font-bold text-ink-1">{ticket.event_name}</p>
                        <p className="text-xs text-ink-5">
                          {t("{reference} · offert à {holder_first_name} {holder_last_name}", {
                            reference: ticket.reference,
                            holder_first_name: ticket.holder_first_name,
                            holder_last_name: ticket.holder_last_name,
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-ink-5">{t("Offert")}</span>
                  </div>
                ) : (
                  <Link
                    key={ticket.id}
                    href={`/billets/${ticket.id}`}
                    className="flex items-center justify-between gap-4 border-b border-hairline-1 px-5 py-4 transition-colors last:border-b-0 hover:bg-hairline-1"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">🎫</span>
                      <div>
                        <p className="text-sm font-bold text-ink-1">{ticket.event_name}</p>
                        <p className="text-xs text-ink-5">{ticket.reference}</p>
                      </div>
                    </div>
                    <span className="text-sm text-link">{t("Voir →")}</span>
                  </Link>
                ),
              )
            )}
          </div>
          <div className="mt-3">
            <Pagination page={ticketPages.page} pageCount={ticketPages.pageCount} onChange={ticketPages.setPage} />
          </div>

          {canResend ? (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleResend}
                disabled={resendState === "loading" || resendState === "sent"}
                className={buttonClass(
                  "secondary",
                  "rounded-full px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60",
                )}
              >
                {resendState === "loading"
                  ? t("Envoi en cours…")
                  : resendState === "sent"
                    ? t("✓ Billets renvoyés")
                    : t("📧 Renvoyer les billets par email")}
              </button>
              {resendState === "error" ? <p className="text-xs text-red-300">{resendError}</p> : null}
            </div>
          ) : null}
        </>
      )}
    </PageShell>
  );
}
