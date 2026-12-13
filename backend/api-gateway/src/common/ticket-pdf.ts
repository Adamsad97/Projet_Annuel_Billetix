import { Logger } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { firstValueFrom } from "rxjs";
import type { UploadService } from "../upload/upload.service";

/** Billet tel que renvoyé par ticket-service (champs utiles à la génération du billet PDF). */
export interface TicketPdfSource {
  id: string;
  reference: string;
  order_id: string;
  event_name: string;
  event_start_at: string;
  event_venue_name: string;
  event_venue_address: string;
  event_city: string;
  artist_name: string;
  ticket_category_name: string;
  unit_price_ttc: number | string;
  seat_info?: string | null;
  holder_first_name: string;
  holder_last_name: string;
  buyer_email: string;
  pdf_url?: string | null;
}

export interface TicketReadyAttachmentItem {
  ticketNumber: string;
  categoryName: string;
  seatInfo?: string | null;
  pdfBase64?: string;
}

const logger = new Logger("TicketPdfHelper");

/** Demande au ticket-service le QR signé Ed25519 (BTX3 v2) et déclenche la génération du PDF. */
export async function emitTicketPdf(
  ticketClient: ClientProxy,
  pdfClient: ClientProxy,
  ticket: TicketPdfSource,
  eventTimezone?: string,
): Promise<void> {
  const { qr_code_url } = await firstValueFrom(
    ticketClient.send<{ qr_code_url: string }>("ticket.get_pdf_qr", { id: ticket.id }),
  );

  pdfClient.emit("pdf.generate_ticket", {
    ticket_id: ticket.id,
    reference: ticket.reference,
    order_id: ticket.order_id,
    event_name: ticket.event_name,
    event_start_at: ticket.event_start_at,
    event_timezone: eventTimezone ?? null,
    event_venue_name: ticket.event_venue_name,
    event_venue_address: ticket.event_venue_address,
    event_city: ticket.event_city,
    artist_name: ticket.artist_name,
    ticket_category_name: ticket.ticket_category_name,
    unit_price_ttc: Number(ticket.unit_price_ttc),
    seat_info: ticket.seat_info ?? null,
    holder_first_name: ticket.holder_first_name,
    holder_last_name: ticket.holder_last_name,
    buyer_email: ticket.buyer_email,
    qr_code_url,
  });
}

/** Attend que pdf-service ait enregistré pdf_url sur le billet. */
export async function waitForTicketPdfUrl(
  ticketClient: ClientProxy,
  ticketId: string,
  maxAttempts: number,
  delayMs: number,
): Promise<string | null> {
  const attempts = Math.max(1, Number(maxAttempts) || 1);
  const waitMs = Math.max(0, Number(delayMs) || 0);
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const ticket = await firstValueFrom(
      ticketClient.send<{ pdf_url?: string | null }>("ticket.get", { id: ticketId }),
    ).catch(() => null);
    if (ticket?.pdf_url) return ticket.pdf_url;
    if (attempt < attempts && waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  return null;
}

/** Assure la disponibilité d'un billet PDF et retourne son localisateur MinIO. */
export async function ensureTicketPdfUrl(
  ticketClient: ClientProxy,
  pdfClient: ClientProxy | undefined,
  ticket: TicketPdfSource,
  maxAttempts: number,
  delayMs: number,
  eventTimezone?: string,
  forceRegenerate = false,
): Promise<string | null> {
  if (!forceRegenerate && ticket.pdf_url) return ticket.pdf_url;
  if (!pdfClient) return null;

  await emitTicketPdf(ticketClient, pdfClient, ticket, eventTimezone);
  return waitForTicketPdfUrl(ticketClient, ticket.id, maxAttempts, delayMs);
}

/** Prépare les billets pour notification.ticket_ready avec les PDFs nominatifs joints en base64. */
export async function prepareTicketReadyItems(params: {
  ticketClient: ClientProxy;
  pdfClient?: ClientProxy;
  uploads?: UploadService;
  tickets: TicketPdfSource[];
  maxAttempts: number;
  delayMs: number;
  eventTimezone?: string;
  forceRegenerate?: boolean;
}): Promise<TicketReadyAttachmentItem[]> {
  const { ticketClient, pdfClient, uploads, tickets, maxAttempts, delayMs, eventTimezone, forceRegenerate } = params;
  if (tickets.length === 0) return [];

  if (pdfClient) {
    await Promise.all(
      tickets.map(async (ticket) => {
        if (!forceRegenerate && ticket.pdf_url) return;
        await emitTicketPdf(ticketClient, pdfClient, ticket, eventTimezone).catch((err) =>
          logger.warn(`Émission PDF billet ${ticket.reference} échouée : ${(err as Error)?.message}`),
        );
      }),
    );
  }

  return Promise.all(
    tickets.map(async (ticket) => {
      const baseItem: TicketReadyAttachmentItem = {
        ticketNumber: ticket.reference,
        categoryName: ticket.ticket_category_name,
        seatInfo: ticket.seat_info,
      };
      if (!uploads) return baseItem;

      try {
        const pdfUrl =
          !forceRegenerate && ticket.pdf_url
            ? ticket.pdf_url
            : pdfClient
              ? await waitForTicketPdfUrl(ticketClient, ticket.id, maxAttempts, delayMs)
              : null;
        if (!pdfUrl) return baseItem;

        const buffer = await uploads.readStoredFile(pdfUrl);
        return { ...baseItem, pdfBase64: buffer.toString("base64") };
      } catch (err) {
        logger.warn(`Lecture PDF billet ${ticket.reference} impossible pour l'email : ${(err as Error)?.message}`);
        return baseItem;
      }
    }),
  );
}
