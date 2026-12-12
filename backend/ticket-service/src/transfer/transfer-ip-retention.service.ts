import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlatformConfigCache } from '../platform-config/platform-config.cache';
import { JobLock } from '../scheduler/job-lock.service';
import { TicketTransfer } from './ticket-transfer.entity';

/** Bornes de ip_retention_days, identiques à celles qu'admin-service impose à la saisie. */
const MIN_DAYS = 30;
const MAX_DAYS = 365;

/**
 * RGPD : efface l'adresse IP et l'appareil des transferts de billets plus anciens que
 * ip_retention_days (réglage admin). Le transfert lui-même reste : expéditeur, destinataire, date.
 */
@Injectable()
export class TransferIpRetentionService {
  private readonly logger = new Logger(TransferIpRetentionService.name);

  constructor(
    @InjectRepository(TicketTransfer) private readonly repo: Repository<TicketTransfer>,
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
  async purge(now: Date = new Date()): Promise<number> {
    const { ip_retention_days } = await this.platformConfig.get();
    const days = clampRetentionDays(ip_retention_days);
    const before = new Date(now.getTime() - days * 86_400_000);

    const result = await this.repo
      .createQueryBuilder()
      .update(TicketTransfer)
      .set({ ip_address: null, user_agent: null })
      .where('created_at < :before', { before })
      .andWhere('(ip_address IS NOT NULL OR user_agent IS NOT NULL)')
      .execute();

    const affected = result.affected ?? 0;
    if (affected > 0) this.logger.log(`${affected} transfert(s) anonymisé(s) (IP de plus de ${days} jours)`);
    return affected;
  }
}

/** Une valeur absente ou hors bornes ne doit ni tout effacer ni tout garder. */
export function clampRetentionDays(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return MAX_DAYS;
  return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.floor(value)));
}
