import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CategoryService } from '../category/category.service';
import { PlatformConfigCache } from '../platform-config/platform-config.cache';
import { TicketCategory } from '../ticket-category/ticket-category.entity';
import { TicketCategoryService } from '../ticket-category/ticket-category.service';
import { ValidationRequestService } from '../validation-request/validation-request.service';
import { VatRateService } from '../vat-rate/vat-rate.service';
import { CancellationMessage } from './cancellation/cancellation-message.entity';
import {
  CancellationRequest,
  CancellationRequestStatus,
  ChangeRequestKind,
} from './cancellation/cancellation-request.entity';
import { Event, EventStatus } from './event.entity';
import { EventService } from './event.service';

const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ONE_DAY_MS = 86_400_000;

describe("EventService — règles d'annulation", () => {
  let service: EventService;
  let eventRepository: { findOne: jest.Mock; manager: { transaction: jest.Mock } };
  let transactionManager: { save: jest.Mock; create: jest.Mock; find: jest.Mock; update: jest.Mock };

  const buildEvent = (eventOverrides: Partial<Event> = {}) =>
    ({
      id: EVENT_ID,
      status: EventStatus.PUBLISHED,
      start_date: new Date(Date.now() + 10 * ONE_DAY_MS),
      ...eventOverrides,
    }) as Event;

  beforeEach(async () => {
    transactionManager = {
      save: jest.fn(async (value) => value),
      create: jest.fn((_entity, value) => value),
      find: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
    };
    eventRepository = {
      findOne: jest.fn(),
      manager: { transaction: jest.fn(async (runInTransaction) => runInTransaction(transactionManager)) },
    };

    const module = await Test.createTestingModule({
      providers: [
        EventService,
        { provide: getRepositoryToken(Event), useValue: eventRepository },
        { provide: getRepositoryToken(TicketCategory), useValue: {} },
        { provide: 'NOTIFICATION_SERVICE', useValue: { emit: jest.fn() } },
        { provide: 'AUTH_SERVICE', useValue: { send: jest.fn() } },
        { provide: PlatformConfigCache, useValue: { get: jest.fn() } },
        { provide: ValidationRequestService, useValue: {} },
        { provide: TicketCategoryService, useValue: {} },
        { provide: CategoryService, useValue: {} },
        { provide: VatRateService, useValue: {} },
      ],
    }).compile();
    service = module.get(EventService);
  });

  describe('assertCancellable', () => {
    it('accepte un événement publié qui n’a pas commencé', () => {
      expect(() => service.assertCancellable(buildEvent())).not.toThrow();
    });

    it('refuse un événement déjà commencé', () => {
      expect(() => service.assertCancellable(buildEvent({ start_date: new Date(Date.now() - 60_000) }))).toThrow(
        expect.objectContaining({ message: expect.stringContaining('déjà commencé') }),
      );
    });

    it('refuse un événement déjà annulé', () => {
      expect(() => service.assertCancellable(buildEvent({ status: EventStatus.CANCELLED }))).toThrow(
        expect.objectContaining({ message: expect.stringContaining('déjà annulé') }),
      );
    });

    it('refuse un événement terminé ou archivé', () => {
      for (const status of [EventStatus.TERMINATED, EventStatus.ARCHIVED]) {
        expect(() => service.assertCancellable(buildEvent({ status }))).toThrow(
          expect.objectContaining({ message: expect.stringContaining('terminé') }),
        );
      }
    });

    it("accepte un événement reporté sans nouvelle date, même si sa date d'origine est passée", () => {
      expect(() =>
        service.assertCancellable(
          buildEvent({ status: EventStatus.POSTPONED, start_date: new Date(Date.now() - ONE_DAY_MS) }),
        ),
      ).not.toThrow();
    });
  });

  describe('cancel', () => {
    it('refuse d’annuler un événement déjà commencé, sans rien modifier', async () => {
      eventRepository.findOne.mockResolvedValue(buildEvent({ start_date: new Date(Date.now() - 60_000) }));
      await expect(service.cancel(EVENT_ID, 'admin-1', {}, true)).rejects.toMatchObject({
        error: expect.objectContaining({ statusCode: 400 }),
      });
      expect(eventRepository.manager.transaction).not.toHaveBeenCalled();
    });

    it('clôture les demandes encore en attente : annulation acceptée, report refusé, avec un message', async () => {
      eventRepository.findOne.mockResolvedValue(buildEvent());
      transactionManager.find.mockResolvedValue([
        { id: 'demande-annulation', kind: ChangeRequestKind.CANCELLATION },
        { id: 'demande-report', kind: ChangeRequestKind.POSTPONEMENT },
      ]);

      const cancelledEvent = await service.cancel(EVENT_ID, 'admin-1', { reason: 'Salle indisponible' }, true);

      expect(cancelledEvent.status).toBe(EventStatus.CANCELLED);
      expect(transactionManager.find).toHaveBeenCalledWith(CancellationRequest, {
        where: { event_id: EVENT_ID, status: CancellationRequestStatus.PENDING },
      });
      expect(transactionManager.update).toHaveBeenCalledWith(
        CancellationRequest,
        'demande-annulation',
        expect.objectContaining({ status: CancellationRequestStatus.APPROVED, decided_by: 'admin-1' }),
      );
      expect(transactionManager.update).toHaveBeenCalledWith(
        CancellationRequest,
        'demande-report',
        expect.objectContaining({ status: CancellationRequestStatus.REJECTED }),
      );
      expect(transactionManager.create).toHaveBeenCalledWith(
        CancellationMessage,
        expect.objectContaining({ request_id: 'demande-annulation', message: expect.stringContaining('close') }),
      );
    });

    it("laisse à l'appelant la demande qu'il est en train d'accepter", async () => {
      eventRepository.findOne.mockResolvedValue(buildEvent());
      transactionManager.find.mockResolvedValue([{ id: 'demande-acceptee', kind: ChangeRequestKind.CANCELLATION }]);

      await service.cancel(EVENT_ID, 'admin-1', {}, true, { decidedRequestId: 'demande-acceptee' });

      expect(transactionManager.update).not.toHaveBeenCalled();
      expect(transactionManager.create).not.toHaveBeenCalledWith(CancellationMessage, expect.anything());
    });
  });
});
