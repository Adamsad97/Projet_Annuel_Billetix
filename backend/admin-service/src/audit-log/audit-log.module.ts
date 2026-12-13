import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './audit-log.entity';
import { AuditLogController } from './audit-log.controller';
import { AuditLogService } from './audit-log.service';
import { IpRetentionService } from './ip-retention.service';
import { PlatformConfigModule } from '../platform-config/platform-config.module';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLog]), PlatformConfigModule],
  controllers: [AuditLogController],
  providers: [AuditLogService, IpRetentionService],
})
export class AuditLogModule {}
