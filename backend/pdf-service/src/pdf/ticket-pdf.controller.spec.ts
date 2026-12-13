import { ConfigService } from '@nestjs/config';
import { RmqContext } from '@nestjs/microservices';
import { of } from 'rxjs';
import { PlatformConfigCache } from '../platform-config/platform-config.cache';
import { TicketPdfController } from './ticket-pdf.controller';
import { TicketPdfService } from './ticket-pdf.service';

jest.mock('puppeteer', () => ({ __esModule: true, default: { launch: jest.fn() } }));

describe('TicketPdfController', () => {
  let controller: TicketPdfController;
  let pdfService: { generate: jest.Mock };
  let ticketClient: { send: jest.Mock };
  let adminClient: { send: jest.Mock };
  let channel: { ack: jest.Mock; sendToQueue: jest.Mock };
  let rmqMessage: { content: Buffer; properties: { headers: Record<string, unknown> } };
  let rmqContext: RmqContext;

  const validPayload = {
    ticket_id: '11111111-1111-4111-8111-111111111111',
    reference: 'TKT-2026-ABCDEF',
    order_id: '22222222-2222-4222-8222-222222222222',
    event_name: 'Concert Test',
    event_start_at: '2026-12-20T20:00:00.000Z',
    event_venue_name: 'Zenith',
    event_venue_address: '1 rue Test',
    event_city: 'Paris',
    artist_name: 'Artiste Test',
    ticket_category_name: 'Fosse',
    unit_price_ttc: 25,
    holder_first_name: 'Awa',
    holder_last_name: 'Diallo',
    buyer_email: 'awa@example.com',
    qr_code_url: 'data:image/png;base64,iVBORw0KGgo=',
  };

  beforeEach(() => {
    pdfService = { generate: jest.fn().mockResolvedValue('http://localhost:9000/tickets/ticket-TKT-2026-ABCDEF.pdf') };
    ticketClient = { send: jest.fn().mockReturnValue(of({ id: validPayload.ticket_id })) };
    adminClient = { send: jest.fn().mockReturnValue({ subscribe: jest.fn() }) };
    channel = { ack: jest.fn(), sendToQueue: jest.fn() };
    rmqMessage = { content: Buffer.from('{}'), properties: { headers: {} } };
    rmqContext = {
      getChannelRef: () => channel,
      getMessage: () => rmqMessage,
    } as unknown as RmqContext;

    const config = { get: jest.fn((_, fallback) => fallback) } as unknown as ConfigService;
    const platformConfig = {
      get: jest.fn().mockResolvedValue({ pdf_generation_max_retry_attempts: 3 }),
    } as unknown as PlatformConfigCache;

    controller = new TicketPdfController(
      pdfService as unknown as TicketPdfService,
      config,
      platformConfig,
      adminClient as never,
    );
    (controller as unknown as { ticketClient: typeof ticketClient }).ticketClient = ticketClient;
  });

  it('écarte un payload invalide et acquitte le message', async () => {
    await controller.generateTicket({ ticket_id: 'invalide' }, rmqContext);

    expect(pdfService.generate).not.toHaveBeenCalled();
    expect(channel.ack).toHaveBeenCalledWith(rmqMessage);
  });

  it('génère le PDF du billet, enregistre pdf_url sur ticket-service et acquitte', async () => {
    await controller.generateTicket(validPayload, rmqContext);

    expect(pdfService.generate).toHaveBeenCalledWith(expect.objectContaining({ reference: 'TKT-2026-ABCDEF' }));
    expect(ticketClient.send).toHaveBeenCalledWith('ticket.set_pdf_url', {
      id: validPayload.ticket_id,
      url: 'http://localhost:9000/tickets/ticket-TKT-2026-ABCDEF.pdf',
    });
    expect(channel.ack).toHaveBeenCalledWith(rmqMessage);
  });

  it('republie le message en cas d’échec avant le plafond de tentatives', async () => {
    pdfService.generate.mockRejectedValue(new Error('Chromium indisponible'));

    await controller.generateTicket(validPayload, rmqContext);

    expect(channel.sendToQueue).toHaveBeenCalledWith(
      'pdf_queue',
      rmqMessage.content,
      expect.objectContaining({ headers: expect.objectContaining({ 'x-pdf-retry-count': 1 }) }),
    );
    expect(channel.ack).toHaveBeenCalledWith(rmqMessage);
  });
});
