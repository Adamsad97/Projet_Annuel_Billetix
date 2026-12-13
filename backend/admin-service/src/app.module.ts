import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './audit-log/audit-log.entity';
import { AuditLogModule } from './audit-log/audit-log.module';
import { PlatformSetting } from './platform-config/platform-config.entity';
import { PlatformConfigModule } from './platform-config/platform-config.module';
import { HealthModule } from './health/health.module';
import { validateEnvironment } from './common/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    // Tâches planifiées (purge RGPD des adresses IP).
    ScheduleModule.forRoot(),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        schema: 'admin_logs',
        entities: [AuditLog, PlatformSetting],
        synchronize: config.get('NODE_ENV') !== 'production',
        migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
        migrationsRun: config.get('NODE_ENV') === 'production',
        // Requêtes SQL affichées seulement à la demande (DB_LOGGING=true) ; erreurs et migrations toujours visibles.
        logging: config.get('DB_LOGGING') === 'true' ? 'all' : ['error', 'warn', 'migration'],
      }),
    }),

    AuditLogModule,
    PlatformConfigModule,
    HealthModule,
  ],
})
export class AppModule {}
