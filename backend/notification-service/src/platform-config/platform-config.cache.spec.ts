import { of, throwError } from 'rxjs';
import { PlatformConfigCache } from './platform-config.cache';

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const START_TIME = new Date('2026-12-12T08:00:00Z').getTime();

describe('PlatformConfigCache (notification-service)', () => {
  let adminClient: { send: jest.Mock };
  let platformConfigCache: PlatformConfigCache;
  let currentTime: number;

  beforeEach(() => {
    currentTime = START_TIME;
    jest.spyOn(Date, 'now').mockImplementation(() => currentTime);
    adminClient = { send: jest.fn().mockReturnValue(of({ email_max_retry_attempts: 7 })) };
    platformConfigCache = new PlatformConfigCache(adminClient as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it("lit la configuration d'admin-service au démarrage du service", async () => {
    await platformConfigCache.onModuleInit();

    expect(adminClient.send).toHaveBeenCalledWith('admin.get_platform_config', {});
    await expect(platformConfigCache.get()).resolves.toEqual({ email_max_retry_attempts: 7 });
  });

  it('réutilise la configuration pendant 5 minutes : pas une requête par email envoyé', async () => {
    await platformConfigCache.onModuleInit();
    currentTime = START_TIME + FIVE_MINUTES_MS - 1;

    await platformConfigCache.get();
    await platformConfigCache.get();

    expect(adminClient.send).toHaveBeenCalledTimes(1);
  });

  it('relit la configuration au-delà de 5 minutes (un réglage admin change sans redémarrage)', async () => {
    await platformConfigCache.onModuleInit();
    adminClient.send.mockReturnValue(of({ email_max_retry_attempts: 2 }));
    currentTime = START_TIME + FIVE_MINUTES_MS + 1;

    await expect(platformConfigCache.get()).resolves.toEqual({ email_max_retry_attempts: 2 });
    expect(adminClient.send).toHaveBeenCalledTimes(2);
  });

  it('garde les valeurs par défaut si admin-service est injoignable au démarrage, sans planter', async () => {
    adminClient.send.mockReturnValue(throwError(() => new Error('admin-service injoignable')));

    await expect(platformConfigCache.onModuleInit()).resolves.toBeUndefined();

    await expect(platformConfigCache.get()).resolves.toMatchObject({
      email_max_retry_attempts: 3,
      email_retry_delay_minutes: 10,
    });
  });

  it("garde les dernières valeurs connues en cas de panne, et réessaie à l'appel suivant", async () => {
    await platformConfigCache.onModuleInit();
    currentTime = START_TIME + FIVE_MINUTES_MS + 1;
    adminClient.send.mockReturnValue(throwError(() => new Error('admin-service injoignable')));

    await expect(platformConfigCache.get()).resolves.toEqual({ email_max_retry_attempts: 7 });

    adminClient.send.mockReturnValue(of({ email_max_retry_attempts: 4 }));
    await expect(platformConfigCache.get()).resolves.toEqual({ email_max_retry_attempts: 4 });
  });
});
