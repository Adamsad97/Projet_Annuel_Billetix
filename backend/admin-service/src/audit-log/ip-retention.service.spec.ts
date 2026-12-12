import { clampRetentionDays, IpRetentionService } from './ip-retention.service';

function buildService(retentionDays: number, anonymizedCount = 3) {
  const queryBuilder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected: anonymizedCount }),
  };
  const auditLogRepository = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const platformConfig = { getAll: jest.fn().mockResolvedValue({ ip_retention_days: retentionDays }) };
  const service = new IpRetentionService(auditLogRepository as never, platformConfig as never);
  return { service, queryBuilder };
}

describe('IpRetentionService', () => {
  const referenceDate = new Date('2026-12-12T03:30:00.000Z');

  it("efface l'IP et l'appareil des entrées plus anciennes que la durée réglée", async () => {
    const { service, queryBuilder } = buildService(180);

    await expect(service.purge(referenceDate)).resolves.toBe(3);

    expect(queryBuilder.set).toHaveBeenCalledWith(expect.objectContaining({ ip_address: null }));
    const [, whereParameters] = queryBuilder.where.mock.calls[0];
    expect(whereParameters.cutoffDate).toEqual(new Date('2026-06-15T03:30:00.000Z'));
  });

  it('ne cible que les entrées qui contiennent encore une IP ou un appareil', async () => {
    const { service, queryBuilder } = buildService(365);
    await service.purge(referenceDate);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(expect.stringContaining('ip_address IS NOT NULL'));
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(expect.stringContaining("jsonb_exists(metadata, 'user_agent')"));
  });

  it('ne plante pas la tâche planifiée si la base est indisponible', async () => {
    const { service, queryBuilder } = buildService(365);
    queryBuilder.execute.mockRejectedValue(new Error('connexion perdue'));
    await expect(service.purgeJob()).resolves.toBeUndefined();
  });
});

describe('clampRetentionDays', () => {
  it('garde une durée valide', () => {
    expect(clampRetentionDays(180)).toBe(180);
  });

  it('ramène une durée hors bornes entre 30 et 365 jours', () => {
    expect(clampRetentionDays(0)).toBe(30);
    expect(clampRetentionDays(-5)).toBe(30);
    expect(clampRetentionDays(5000)).toBe(365);
  });

  it('garde le maximum légal si la valeur est illisible', () => {
    expect(clampRetentionDays(NaN)).toBe(365);
  });
});
