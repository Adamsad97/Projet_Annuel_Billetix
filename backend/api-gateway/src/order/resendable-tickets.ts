import { BadRequestException } from "@nestjs/common";

import type { TicketPdfSource } from "../common/ticket-pdf";

/** Billet tel que renvoyé par ticket.get_by_order (champs utiles au renvoi et au PDF). */
export interface OrderTicket extends Partial<TicketPdfSource> {
  reference: string;
  ticket_category_name: string;
  seat_info: string | null;
  status: string;
  buyer_id: string;
}

// Seuls ces billets permettent encore d'entrer : utilisé, annulé, remboursé ou en revente n'ont plus à être renvoyés.
const USABLE_STATUSES = new Set(["GENERATED", "SENT"]);

/**
 * Billets d'une commande que l'on peut renvoyer par email : encore utilisables et toujours
 * détenus par l'acheteur de la commande (un billet offert ou revendu appartient à quelqu'un d'autre).
 */
export function resendableTickets(tickets: OrderTicket[], buyerId: string): OrderTicket[] {
  const usable = tickets.filter((ticket) => USABLE_STATUSES.has(ticket.status) && ticket.buyer_id === buyerId);
  if (usable.length === 0) {
    throw new BadRequestException(
      "Aucun billet à renvoyer : les billets de cette commande ont déjà été utilisés, annulés ou ne vous appartiennent plus.",
    );
  }
  return usable;
}
