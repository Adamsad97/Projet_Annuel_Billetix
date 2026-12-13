import puppeteer from 'puppeteer';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MinioService } from '../storage/minio.service';
import type { TicketPdfDto } from './dto/ticket-pdf.dto';
import { TicketPdfService } from './ticket-pdf.service';

jest.mock('puppeteer', () => ({ __esModule: true, default: { launch: jest.fn() } }));

describe('TicketPdfService', () => {
  let service: TicketPdfService;
  let uploadPdf: jest.Mock;

  beforeEach(async () => {
    uploadPdf = jest.fn().mockResolvedValue('http://localhost:9000/tickets/ticket-TKT-2026-ABCDEF.pdf');
    const module = await Test.createTestingModule({
      providers: [
        TicketPdfService,
        { provide: MinioService, useValue: { uploadPdf } },
        { provide: ConfigService, useValue: { get: jest.fn((_, defaultValue) => defaultValue) } },
      ],
    }).compile();

    service = module.get(TicketPdfService);
  });

  const sampleTicket: TicketPdfDto = {
    ticket_id: '11111111-1111-4111-8111-111111111111',
    reference: 'TKT-2026-ABCDEF',
    order_id: '22222222-2222-4222-8222-222222222222',
    event_name: 'Soirée Jazz <Live>',
    event_start_at: '2026-12-20T20:00:00.000Z',
    event_timezone: 'Europe/Paris',
    event_venue_name: 'Salle Pleyel',
    event_venue_address: '252 Rue du Faubourg Saint-Honoré',
    event_city: 'Paris',
    artist_name: 'Miles & Co',
    ticket_category_name: 'Carré Or',
    unit_price_ttc: 45,
    seat_info: 'Rang A - Place 12',
    holder_first_name: 'Awa',
    holder_last_name: 'Diallo <VIP>',
    buyer_email: 'awa@example.com',
    qr_code_url: 'data:image/png;base64,iVBORw0KGgo=',
  };

  it('génère un billet nominatif avec QR code signé, logo BilleTix et échappement XSS', () => {
    const html = service.buildHtml(sampleTicket);
    expect(html).toContain('Bille<span>Tix</span>');
    expect(html).toContain('#e8532b');
    expect(html).toContain('TKT-2026-ABCDEF');
    expect(html).toContain('Soirée Jazz &lt;Live&gt;');
    expect(html).toContain('Awa Diallo &lt;VIP&gt;');
    expect(html).toContain('Carré Or — Rang A - Place 12');
    expect(html).toContain('45.00 € TTC');
    expect(html).toContain('src="data:image/png;base64,iVBORw0KGgo="');
  });

  it('affiche "Gratuit" pour un billet à 0 €', () => {
    const html = service.buildHtml({ ...sampleTicket, unit_price_ttc: 0 });
    expect(html).toContain('Gratuit');
  });

  it('génère le PDF via Puppeteer et le dépose dans le bucket privé tickets', async () => {
    const setContent = jest.fn().mockResolvedValue(undefined);
    const pdf = jest.fn().mockResolvedValue(Uint8Array.from(Buffer.from('%PDF-1.4')));
    const close = jest.fn().mockResolvedValue(undefined);
    (puppeteer.launch as jest.Mock).mockResolvedValue({
      newPage: jest.fn().mockResolvedValue({ setContent, pdf }),
      close,
    });

    const url = await service.generate(sampleTicket);

    expect(setContent).toHaveBeenCalledWith(expect.stringContaining('TKT-2026-ABCDEF'), { waitUntil: 'load' });
    expect(pdf).toHaveBeenCalledWith(expect.objectContaining({ format: 'A5', printBackground: true }));
    expect(close).toHaveBeenCalled();
    expect(uploadPdf).toHaveBeenCalledWith(
      'ticket-TKT-2026-ABCDEF.pdf',
      expect.any(Buffer),
      'tickets',
    );
    expect(url).toBe('http://localhost:9000/tickets/ticket-TKT-2026-ABCDEF.pdf');
  });
});
