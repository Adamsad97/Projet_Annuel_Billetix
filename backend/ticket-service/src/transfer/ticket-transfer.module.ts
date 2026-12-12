import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TicketTransferController } from './ticket-transfer.controller';
import { TicketTransfer } from './ticket-transfer.entity';
import { TicketTransferService } from './ticket-transfer.service';
import { TransferRevertRequest } from './transfer-revert-request.entity';
import { TransferIpRetentionService } from './transfer-ip-retention.service';
import { JobLockModule } from '../scheduler/job-lock.module';

@Module({
  imports: [TypeOrmModule.forFeature([TicketTransfer, TransferRevertRequest]), JobLockModule],
  controllers: [TicketTransferController],
  providers: [TicketTransferService, TransferIpRetentionService],
})
export class TicketTransferModule {}
