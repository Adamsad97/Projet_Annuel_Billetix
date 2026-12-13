import { clampRetentionDays, TransferIpRetentionService } from './transfer-ip-retention.service';

function buildService(retentionDays: number | undefined, anonymizedCount = 2) {
  const queryBuilder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected: anonymizedCount }),
  };
  const transferRepository = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const platformConfig = { get: jest.fn().mockResolvedValue({ ip_retention_days: retentionDays }) };
  const jobLock = {
    runOncePerPeriod: jest.fn((_jobName: string, _periodSeconds: number, runJob: () => Promise<unknown>) => runJob()),
  };
  const service = new TransferIpRetentionService(
    transferRepository as never,
    platformConfig as never,
    jobLock as never,
  );
  return { service, queryBuilder, jobLock };
}

describe('TransferIpRetentionService', () => {
  const referenceDate = new Date('2026-12-12T03:45:00.000Z');

  it("efface l'IP et l'appareil des transferts plus anciens que la durée réglée", async () => {
    const { service, queryBuilder } = buildService(180);

    await expect(service.purge(referenceDate)).resolves.toBe(2);

    expect(queryBuilder.set).toHaveBeenCalledWith({ ip_address: null, user_agent: null });
    const [, whereParameters] = queryBuilder.where.mock.calls[0];
    expect(whereParameters.cutoffDate).toEqual(new Date('2026-06-15T03:45:00.000Z'));
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(expect.stringContaining('ip_address IS NOT NULL'));
  });

  it("garde 365 jours si le réglage n'est pas encore connu (admin-service injoignable)", async () => {
    const { service, queryBuilder } = buildService(undefined);
    await service.purge(referenceDate);
    const [, whereParameters] = queryBuilder.where.mock.calls[0];
    expect(whereParameters.cutoffDate).toEqual(new Date('2025-12-12T03:45:00.000Z'));
  });

  it("ne lance la purge qu'une fois quand plusieurs copies du service tournent", async () => {
    const { service, jobLock } = buildService(365);
    await service.purgeJob();
    expect(jobLock.runOncePerPeriod).toHaveBeenCalledWith('purge-transfer-ip-addresses', 3600, expect.any(Function));
  });

  it('ne plante pas la tâche planifiée si la base est indisponible', async () => {
    const { service, queryBuilder } = buildService(365);
    queryBuilder.execute.mockRejectedValue(new Error('connexion perdue'));
    await expect(service.purgeJob()).resolves.toBeUndefined();
  });
});

describe('clampRetentionDays', () => {
  it('ramène une durée hors bornes entre 30 et 365 jours', () => {
    expect(clampRetentionDays(180)).toBe(180);
    expect(clampRetentionDays(0)).toBe(30);
    expect(clampRetentionDays(5000)).toBe(365);
    expect(clampRetentionDays(NaN)).toBe(365);
  });
});
