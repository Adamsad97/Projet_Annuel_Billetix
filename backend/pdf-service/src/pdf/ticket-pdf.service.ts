import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MinioService } from '../storage/minio.service';
import type { TicketPdfDto } from './dto/ticket-pdf.dto';
import { BRAND, LOGO_HTML, escapeHtml, renderHtmlToPdf } from './pdf-render.util';

@Injectable()
export class TicketPdfService {
  private readonly logger = new Logger(TicketPdfService.name);

  constructor(
    private readonly minio: MinioService,
    private readonly config: ConfigService,
  ) {}

  async generate(data: TicketPdfDto): Promise<string> {
    const pdfBuffer = await renderHtmlToPdf(this.buildHtml(data), {
      format: 'A5',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });

    const key = `ticket-${data.reference}.pdf`;
    const bucket = this.config.get<string>('MINIO_BUCKET_TICKETS', 'tickets');
    const url = await this.minio.uploadPdf(key, pdfBuffer, bucket);
    this.logger.log(`Billet PDF généré : ${key}`);
    return url;
  }

  buildHtml(ticketData: TicketPdfDto): string {
    const date = new Date(ticketData.event_start_at);
    const timeZone = ticketData.event_timezone || 'Europe/Paris';
    const formattedDate = date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone,
    });
    const formattedTime = date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    });
    const price = Number(ticketData.unit_price_ttc);
    const priceLabel = price === 0 ? 'Gratuit' : `${price.toFixed(2)} € TTC`;
    const showArtist =
      ticketData.artist_name.trim().toLowerCase() !== ticketData.event_name.trim().toLowerCase();

    return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Arial', sans-serif; background: #fff; width: 148mm; min-height: 210mm; color: #111827; }
    .ticket {
      width: 148mm;
      min-height: 210mm;
      display: flex;
      flex-direction: column;
      border: 2px solid ${BRAND};
      border-radius: 12px;
      overflow: hidden;
    }
    .header {
      background: #fff7f4;
      border-bottom: 2px solid ${BRAND};
      padding: 14px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .logo { display: inline-flex; align-items: flex-start; }
    .logo-text { display: flex; flex-direction: column; align-items: flex-end; line-height: 1; }
    .logo-word { font-size: 24px; font-weight: 900; letter-spacing: -1.2px; color: #111827; }
    .logo-word span { color: ${BRAND}; }
    .logo-tagline { font-size: 8px; font-weight: 700; color: ${BRAND}; margin-top: 1px; padding-right: 2px; }
    .logo svg { margin-left: -3px; margin-top: -6px; width: 40px; height: 32px; }
    .ref { text-align: right; font-size: 10px; color: #6b7280; line-height: 1.4; }
    .ref strong { display: block; color: #111827; font-size: 11px; }

    .event-band { background: #fdeee8; padding: 14px 18px; border-bottom: 1px solid #f6d5c8; }
    .event-name { font-size: 17px; font-weight: 800; color: #111827; line-height: 1.25; }
    .artist { font-size: 12px; color: ${BRAND}; font-weight: 700; margin-top: 4px; }

    .info-grid { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px dashed #d1d5db; }
    .info-cell { padding: 11px 16px; border-right: 1px dashed #d1d5db; }
    .info-cell:last-child { border-right: none; }
    .info-label { font-size: 9px; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px; }
    .info-value { font-size: 11px; font-weight: 600; color: #111827; margin-top: 3px; line-height: 1.4; }

    .holder-section { padding: 12px 18px; border-bottom: 1px dashed #d1d5db; background: #fafafa; }
    .holder-name { font-size: 14px; font-weight: 700; color: #111827; margin-top: 2px; }
    .holder-email { font-size: 10px; color: #6b7280; margin-top: 2px; }

    .qr-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 18px;
      flex: 1;
    }
    .qr-section img {
      width: 150px;
      height: 150px;
      padding: 6px;
      border: 3px solid ${BRAND};
      border-radius: 10px;
      background: #fff;
    }
    .qr-label {
      font-size: 10px;
      font-weight: 700;
      color: #374151;
      margin-top: 10px;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .qr-hint {
      font-size: 9px;
      color: #6b7280;
      margin-top: 4px;
      text-align: center;
      max-width: 110mm;
      line-height: 1.4;
    }

    .price-bar {
      background: ${BRAND};
      color: #fff;
      padding: 10px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 700;
    }
    .footer {
      padding: 8px 14px;
      font-size: 8.5px;
      color: #6b7280;
      text-align: center;
      background: #f9fafb;
      border-top: 1px solid #e5e7eb;
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="header">
      ${LOGO_HTML}
      <div class="ref">
        Billet nominatif
        <strong>${escapeHtml(ticketData.reference)}</strong>
      </div>
    </div>

    <div class="event-band">
      <div class="event-name">${escapeHtml(ticketData.event_name)}</div>
      ${showArtist ? `<div class="artist">${escapeHtml(ticketData.artist_name)}</div>` : ''}
    </div>

    <div class="info-grid">
      <div class="info-cell">
        <div class="info-label">Date &amp; heure</div>
        <div class="info-value">${escapeHtml(formattedDate)}<br/>à ${escapeHtml(formattedTime)}</div>
      </div>
      <div class="info-cell">
        <div class="info-label">Lieu</div>
        <div class="info-value">${escapeHtml(ticketData.event_venue_name)}<br/>${escapeHtml(ticketData.event_venue_address)}, ${escapeHtml(ticketData.event_city)}</div>
      </div>
    </div>

    <div class="holder-section">
      <div class="info-label">Titulaire du billet</div>
      <div class="holder-name">${escapeHtml(ticketData.holder_first_name)} ${escapeHtml(ticketData.holder_last_name)}</div>
      <div class="holder-email">${escapeHtml(ticketData.buyer_email)}</div>
    </div>

    <div class="qr-section">
      <img src="${ticketData.qr_code_url}" alt="QR code du billet ${escapeHtml(ticketData.reference)}" />
      <div class="qr-label">QR code signé à usage unique</div>
      <div class="qr-hint">
        Présentez ce billet à l'entrée (imprimé ou sur écran). Tout double scan ou billet revendu/transféré est automatiquement bloqué.
      </div>
    </div>

    <div class="price-bar">
      <span>${escapeHtml(ticketData.ticket_category_name)}${ticketData.seat_info ? ` — ${escapeHtml(ticketData.seat_info)}` : ''}</span>
      <span>${priceLabel}</span>
    </div>

    <div class="footer">
      Billet nominatif généré par BilleTix — Document à conserver jusqu'à la fin de l'événement.
    </div>
  </div>
</body>
</html>`;
  }
}
