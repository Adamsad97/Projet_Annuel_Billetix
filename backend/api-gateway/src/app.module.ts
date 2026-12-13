import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { ThrottlerStorageRedisService } from "@nest-lab/throttler-storage-redis";
import { AdminModule } from "./admin/admin.module";
import { AuthModule } from "./auth/auth.module";
import { DisputesModule } from "./disputes/disputes.module";
import { AdminAlertsModule } from "./admin-alerts/admin-alerts.module";
import { CreditNotesModule } from "./credit-notes/credit-notes.module";
import { MicroserviceClientsModule } from "./microservice-clients.module";
import { UploadModule } from "./upload/upload.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { EventModule } from "./event/event.module";
import { OrderModule } from "./order/order.module";
import { PaymentModule } from "./payment/payment.module";
import { TicketModule } from "./ticket/ticket.module";
import { UserModule } from "./user/user.module";
import { HealthModule } from "./health/health.module";
import { PlatformModule } from "./platform/platform.module";
import { JwtGuard } from "./common/guards/jwt.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { MaintenanceGuard } from "./maintenance/maintenance.guard";
import { validateEnvironment } from "./common/config/env.validation";
import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";
import { TimeoutInterceptor } from "./common/interceptors/timeout.interceptor";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),

    // Compteurs dans Redis quand REDIS_URL est défini : partagés entre toutes les copies de la passerelle
    // et conservés à son redémarrage. Sans Redis (développement, tests), compteurs en mémoire.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const redisUrl = config.get<string>("REDIS_URL");
        return {
          throttlers: [{ ttl: 60_000, limit: 100 }],
          storage: redisUrl ? new ThrottlerStorageRedisService(redisUrl) : undefined,
        };
      },
    }),

    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("JWT_ACCESS_SECRET"),
      }),
    }),

    MicroserviceClientsModule,
    CreditNotesModule,
    AdminAlertsModule,
    DisputesModule,

    AuthModule,
    UserModule,
    EventModule,
    OrderModule,
    TicketModule,
    PaymentModule,
    RealtimeModule,
    AdminModule,
    UploadModule,
    HealthModule,
    PlatformModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Après JwtGuard : sur une route protégée, le rôle de l'utilisateur est déjà connu.
    { provide: APP_GUARD, useClass: MaintenanceGuard },
    // Journal en premier : il mesure aussi les requêtes coupées par le délai.
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
  ],
})
export class AppModule {}
