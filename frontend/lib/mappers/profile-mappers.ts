// Convertit les données réelles (commandes, billets) pour les composants du profil.

import type { ApiOrder, ApiOrderItem, ApiPaymentMethod } from "@/lib/api/orders";
import type { ApiTicket, ApiTicketStatus } from "@/lib/api/tickets";
import type { ProfileOrder, ProfileTicket, TicketStatus, OrderStatus } from "@/lib/constants/profile";
import type { TicketDetail } from "@/lib/constants/ticket-detail";
import { euros as currency } from "@/lib/format/money";
import { dayOfMonth, longDate as dateFormatter, shortMonth, time as timeFormatter } from "@/lib/format/dates";
import { t, msg } from "@/lib/i18n/translate";

function ticketStatusFor(status: ApiTicketStatus): TicketStatus {
  switch (status) {
    case "USED":
      return "used";
    case "FOR_RESALE":
      return "for_resale";
    case "CANCELLED":
    case "REFUNDED":
      return "cancelled";
    case "GENERATED":
    case "SENT":
    default:
      return "valid";
  }
}

export function apiTicketToProfileTicket(ticket: ApiTicket): ProfileTicket {
  return {
    id: ticket.id,
    eventId: ticket.event_id,
    eventName: ticket.event_name,
    categoryName: ticket.ticket_category_name,
    startAt: ticket.event_start_at,
    timeLabel: timeFormatter.format(new Date(ticket.event_start_at)),
    reference: ticket.reference,
    title: `${ticket.event_name} — ${ticket.ticket_category_name}`,
    dateLabel: dateFormatter.format(new Date(ticket.event_start_at)),
    dayLabel: dayOfMonth.format(new Date(ticket.event_start_at)),
    monthLabel: shortMonth.format(new Date(ticket.event_start_at)),
    venue: `${ticket.event_venue_name}, ${ticket.event_city}`,
    emoji: "🎫",
    iconBg: "bg-blue-500/15",
    status: ticketStatusFor(ticket.status),
    receivedFromLabel: ticket.received_from
      ? t("Reçu de {first_name} {value}.", {
          first_name: ticket.received_from.first_name,
          value: ticket.received_from.last_name.charAt(0),
        })
      : undefined,
    resalePurchaseLabel: ticket.resale_purchase
      ? ticket.resale_purchase.at
        ? t("Acheté en revente le {date}", { date: dateFormatter.format(new Date(ticket.resale_purchase.at)) })
        : t("Acheté en revente")
      : undefined,
  };
}

export function orderStatusFor(status: ApiOrder["status"]): OrderStatus {
  switch (status) {
    case "PENDING_PAYMENT":
      return "pending";
    case "CANCELLED":
      return "cancelled";
    case "REFUNDED":
      return "refunded";
    case "TICKETS_SENT":
    case "CONFIRMED":
    default:
      return "sent";
  }
}

export function apiTicketToDetail(ticket: ApiTicket): TicketDetail {
  const start = new Date(ticket.event_start_at);
  return {
    id: ticket.id,
    reference: ticket.reference,
    eventName: ticket.event_name,
    venueName: ticket.event_venue_name,
    address: ticket.event_venue_address,
    city: ticket.event_city,
    dateLabel: dateFormatter.format(start),
    timeLabel: timeFormatter.format(start),
    holderName: `${ticket.holder_first_name} ${ticket.holder_last_name}`,
    categoryName: ticket.ticket_category_name,
    priceLabel: Number(ticket.unit_price_ttc) === 0 ? t("Gratuit") : currency.format(Number(ticket.unit_price_ttc)),
    // Statut d'affichage complet : en revente, annulé ou remboursé, pas seulement utilisé ou valide.
    status: ticketStatusFor(ticket.status),
    emoji: "🎫",
    band: "bg-slate-800",
    unitPriceTtc: Number(ticket.unit_price_ttc),
    orderId: ticket.order_id,
    receivedFrom: ticket.received_from
      ? {
          name: `${ticket.received_from.first_name} ${ticket.received_from.last_name}`,
          email: ticket.received_from.email,
          dateLabel: dateFormatter.format(new Date(ticket.received_from.at)),
        }
      : undefined,
    resalePurchase: ticket.resale_purchase
      ? {
          dateLabel: ticket.resale_purchase.at ? dateFormatter.format(new Date(ticket.resale_purchase.at)) : "—",
          priceLabel: currency.format(ticket.resale_purchase.price),
        }
      : undefined,
  };
}

export function apiOrderToProfileOrder(order: ApiOrder, ticketCount: number): ProfileOrder {
  return {
    id: order.id,
    reference: order.reference,
    eventName: order.event_name ?? undefined,
    eventId: order.event_id,
    eventDateLabel: order.event_start_at ? dateFormatter.format(new Date(order.event_start_at)) : undefined,
    amountLabel: currency.format(Number(order.total_amount_ttc)),
    dateLabel: t("Passée le {value}", { value: dateFormatter.format(new Date(order.created_at)) }),
    ticketCountLabel:
      ticketCount > 1 ? t("{count} billets", { count: ticketCount }) : t("{count} billet", { count: ticketCount }),
    status: orderStatusFor(order.status),
  };
}

const paymentMethodLabels: Record<ApiPaymentMethod, string> = {
  STRIPE: msg("Carte bancaire"),
  FREE: msg("Gratuit"),
};

export function apiOrderItemsToLines(items: ApiOrderItem[]): { label: string; amount: number }[] {
  return items.map((item) => ({
    label: `${item.quantity}× ${item.ticket_category_name}`,
    amount: Number(item.total_price_ttc),
  }));
}

export function paymentMethodLabel(method: ApiPaymentMethod): string {
  return t(paymentMethodLabels[method] ?? method);
}
