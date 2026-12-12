import { clampRetentionDays, IpRetentionService } from './ip-retention.service';

function buildService(retentionDays: number, affected = 3) {
  const qb = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected }),
  };
  const repo = { createQueryBuilder: jest.fn(() => qb) };
  const platformConfig = { getAll: jest.fn().mockResolvedValue({ ip_retention_days: retentionDays }) };
  const service = new IpRetentionService(repo as never, platformConfig as never);
  return { service, qb };
}

describe('IpRetentionService', () => {
  const now = new Date('2026-12-12T03:30:00.000Z');

  it("efface l'IP et l'appareil des entrées plus anciennes que la durée réglée", async () => {
    const { service, qb } = buildService(180);

    await expect(service.purge(now)).resolves.toBe(3);

    expect(qb.set).toHaveBeenCalledWith(expect.objectContaining({ ip_address: null }));
    const [, params] = qb.where.mock.calls[0];
    expect(params.before).toEqual(new Date('2026-06-15T03:30:00.000Z'));
  });

  it('ne cible que les entrées qui contiennent encore une IP ou un appareil', async () => {
    const { service, qb } = buildService(365);
    await service.purge(now);
    expect(qb.andWhere).toHaveBeenCalledWith(expect.stringContaining('ip_address IS NOT NULL'));
    expect(qb.andWhere).toHaveBeenCalledWith(expect.stringContaining("jsonb_exists(metadata, 'user_agent')"));
  });

  it('ne plante pas la tâche planifiée si la base est indisponible', async () => {
    const { service, qb } = buildService(365);
    qb.execute.mockRejectedValue(new Error('connexion perdue'));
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
