import { Controller, Get, Header, Inject } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { firstValueFrom } from "rxjs";
import { Public } from "../common/decorators/public.decorator";
import { pickPublicSettings, PublicSettings } from "./public-settings";

@ApiTags("platform")
@Controller("platform")
export class PlatformController {
  constructor(@Inject("ADMIN_SERVICE") private readonly adminClient: ClientProxy) {}

  /** Réglages d'affichage publics (ex. éléments par page) : liste blanche, aucune donnée sensible. */
  @Public()
  @Get("settings")
  // Court : l'activation ou la levée de la maintenance doit atteindre les visiteurs rapidement.
  @Header("Cache-Control", "public, max-age=15")
  @ApiOperation({ summary: "Réglages d'affichage publics de la plateforme" })
  async getPublicSettings(): Promise<PublicSettings> {
    const platformConfig = (await firstValueFrom(this.adminClient.send("admin.get_platform_config", {}))) as Record<
      string,
      unknown
    >;
    return pickPublicSettings(platformConfig);
  }
}
