import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlatformConfigCache } from '../platform-config/platform-config.cache';
import { JobLock } from '../scheduler/job-lock.service';
import { TicketTransfer } from './ticket-transfer.entity';

/** Bornes de ip_retention_days, identiques à celles qu'admin-service impose à la saisie. */
const MIN_RETENTION_DAYS = 30;
const MAX_RETENTION_DAYS = 365;
const ONE_DAY_MS = 86_400_000;

/**
 * RGPD : efface l'adresse IP et l'appareil des transferts de billets plus anciens que
 * ip_retention_days (réglage admin). Le transfert lui-même reste : expéditeur, destinataire, date.
 */
@Injectable()
export class TransferIpRetentionService {
  private readonly logger = new Logger(TransferIpRetentionService.name);

  constructor(
    @InjectRepository(TicketTransfer) private readonly transferRepository: Repository<TicketTransfer>,
    private readonly platformConfig: PlatformConfigCache,
    private readonly jobLock: JobLock,
  ) {}

  @Cron('45 3 * * *')
  async purgeJob(): Promise<void> {
    try {
      await this.jobLock.runOncePerPeriod('purge-transfer-ip-addresses', 3600, () => this.purge());
    } catch (error) {
      this.logger.error(`Purge des adresses IP des transferts impossible : ${(error as Error).message}`);
    }
  }

  /** @returns nombre de transferts dont l'IP ou l'appareil a été effacé. */
  async purge(referenceDate: Date = new Date()): Promise<number> {
    const { ip_retention_days } = await this.platformConfig.get();
    const retentionDays = clampRetentionDays(ip_retention_days);
    const cutoffDate = new Date(referenceDate.getTime() - retentionDays * ONE_DAY_MS);

    const updateResult = await this.transferRepository
      .createQueryBuilder()
      .update(TicketTransfer)
      .set({ ip_address: null, user_agent: null })
      .where('created_at < :cutoffDate', { cutoffDate })
      .andWhere('(ip_address IS NOT NULL OR user_agent IS NOT NULL)')
      .execute();

    const anonymizedCount = updateResult.affected ?? 0;
    if (anonymizedCount > 0) {
      this.logger.log(`${anonymizedCount} transfert(s) anonymisé(s) (IP de plus de ${retentionDays} jours)`);
    }
    return anonymizedCount;
  }
}

/** Une valeur absente ou hors bornes ne doit ni tout effacer ni tout garder. */
export function clampRetentionDays(configuredDays: number | undefined): number {
  if (typeof configuredDays !== 'number' || !Number.isFinite(configuredDays)) return MAX_RETENTION_DAYS;
  return Math.min(MAX_RETENTION_DAYS, Math.max(MIN_RETENTION_DAYS, Math.floor(configuredDays)));
}
