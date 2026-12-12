import { Module } from "@nestjs/common";
import { PlatformController } from "./platform.controller";

/** Réglages publics de la plateforme ; le client ADMIN_SERVICE vient de MicroserviceClientsModule (global). */
@Module({
  controllers: [PlatformController],
})
export class PlatformModule {}
