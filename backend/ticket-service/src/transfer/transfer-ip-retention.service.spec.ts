import { clampRetentionDays, TransferIpRetentionService } from './transfer-ip-retention.service';

function buildService(retentionDays: number | undefined, affected = 2) {
  const qb = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected }),
  };
  const repo = { createQueryBuilder: jest.fn(() => qb) };
  const platformConfig = { get: jest.fn().mockResolvedValue({ ip_retention_days: retentionDays }) };
  const jobLock = { runOncePerPeriod: jest.fn((_name: string, _period: number, job: () => Promise<unknown>) => job()) };
  const service = new TransferIpRetentionService(repo as never, platformConfig as never, jobLock as never);
  return { service, qb, jobLock };
}

describe('TransferIpRetentionService', () => {
  const now = new Date('2026-12-12T03:45:00.000Z');

  it("efface l'IP et l'appareil des transferts plus anciens que la durée réglée", async () => {
    const { service, qb } = buildService(180);

    await expect(service.purge(now)).resolves.toBe(2);

    expect(qb.set).toHaveBeenCalledWith({ ip_address: null, user_agent: null });
    const [, params] = qb.where.mock.calls[0];
    expect(params.before).toEqual(new Date('2026-06-15T03:45:00.000Z'));
    expect(qb.andWhere).toHaveBeenCalledWith(expect.stringContaining('ip_address IS NOT NULL'));
  });

  it("garde 365 jours si le réglage n'est pas encore connu (admin-service injoignable)", async () => {
    const { service, qb } = buildService(undefined);
    await service.purge(now);
    const [, params] = qb.where.mock.calls[0];
    expect(params.before).toEqual(new Date('2025-12-12T03:45:00.000Z'));
  });

  it("ne lance la purge qu'une fois quand plusieurs copies du service tournent", async () => {
    const { service, jobLock } = buildService(365);
    await service.purgeJob();
    expect(jobLock.runOncePerPeriod).toHaveBeenCalledWith('purge-transfer-ip-addresses', 3600, expect.any(Function));
  });

  it('ne plante pas la tâche planifiée si la base est indisponible', async () => {
    const { service, qb } = buildService(365);
    qb.execute.mockRejectedValue(new Error('connexion perdue'));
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
