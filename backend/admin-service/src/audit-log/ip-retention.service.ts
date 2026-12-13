import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlatformConfigService } from '../platform-config/platform-config.service';
import { IP_RETENTION_MAX_DAYS, IP_RETENTION_MIN_DAYS } from '../platform-config/setting-catalog';
import { AuditLog } from './audit-log.entity';

/**
 * RGPD : efface l'adresse IP et l'appareil (metadata.user_agent) des entrées du journal d'audit plus
 * anciennes que ip_retention_days. L'entrée reste : qui a fait quoi, et quand, demeure traçable.
 * Requête idempotente : si plusieurs copies du service la lancent, le résultat est le même.
 */
@Injectable()
export class IpRetentionService {
  private readonly logger = new Logger(IpRetentionService.name);

  constructor(
    @InjectRepository(AuditLog) private readonly auditLogRepository: Repository<AuditLog>,
    private readonly platformConfig: PlatformConfigService,
  ) {}

  @Cron('30 3 * * *')
  async purgeJob(): Promise<void> {
    try {
      await this.purge();
    } catch (error) {
      this.logger.error(`Purge des adresses IP impossible : ${(error as Error).message}`);
    }
  }

  /** @returns nombre d'entrées dont l'IP ou l'appareil a été effacé. */
  async purge(referenceDate: Date = new Date()): Promise<number> {
    const { ip_retention_days } = await this.platformConfig.getAll();
    const retentionDays = clampRetentionDays(ip_retention_days);
    const cutoffDate = new Date(referenceDate.getTime() - retentionDays * ONE_DAY_MS);

    const updateResult = await this.auditLogRepository
      .createQueryBuilder()
      .update(AuditLog)
      .set({ ip_address: null, metadata: () => "metadata - 'user_agent'" })
      .where('created_at < :cutoffDate', { cutoffDate })
      .andWhere("(ip_address IS NOT NULL OR jsonb_exists(metadata, 'user_agent'))")
      .execute();

    const anonymizedCount = updateResult.affected ?? 0;
    if (anonymizedCount > 0)
      this.logger.log(
        `${anonymizedCount} entrée(s) du journal d'audit anonymisée(s) (IP de plus de ${retentionDays} jours)`,
      );
    return anonymizedCount;
  }
}

const ONE_DAY_MS = 86_400_000;

/** Une valeur hors bornes en base (saisie avant la validation, NaN) ne doit ni tout effacer ni tout garder. */
export function clampRetentionDays(configuredDays: number): number {
  if (!Number.isFinite(configuredDays)) return IP_RETENTION_MAX_DAYS;
  return Math.min(IP_RETENTION_MAX_DAYS, Math.max(IP_RETENTION_MIN_DAYS, Math.floor(configuredDays)));
}
