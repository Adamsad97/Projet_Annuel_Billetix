import { CanActivate, ExecutionContext, Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { ClientProxy } from "@nestjs/microservices";
import { Request } from "express";
import { firstValueFrom, timeout } from "rxjs";
import { isAdministratorRole, isOpenDuringMaintenance, MAINTENANCE_ERROR_CODE } from "./maintenance-routes";

// Durée pendant laquelle l'état lu est réutilisé, pour ne pas interroger admin-service à chaque requête
// (réglage technique : l'activation prend effet en quelques secondes).
const MAINTENANCE_STATE_CACHE_MILLISECONDS = 5_000;
const MAINTENANCE_STATE_READ_TIMEOUT_MILLISECONDS = 2_000;

/** Mode maintenance (réglage admin maintenance_mode) : refuse en 503 tout ce qui n'est ni ouvert ni demandé par un admin. */
@Injectable()
export class MaintenanceGuard implements CanActivate {
  private cachedState: { readAt: number; enabled: Promise<boolean> } | null = null;

  constructor(
    @Inject("ADMIN_SERVICE") private readonly adminClient: ClientProxy,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== "http") return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (isOpenDuringMaintenance(request.path)) return true;
    if (!(await this.isMaintenanceEnabled())) return true;
    if (isAdministratorRole(this.requesterRole(request))) return true;

    throw new ServiceUnavailableException({
      statusCode: 503,
      code: MAINTENANCE_ERROR_CODE,
      message: "La plateforme est en maintenance. Veuillez réessayer dans quelques instants.",
    });
  }

  private isMaintenanceEnabled(): Promise<boolean> {
    const now = Date.now();
    if (!this.cachedState || now - this.cachedState.readAt >= MAINTENANCE_STATE_CACHE_MILLISECONDS) {
      this.cachedState = {
        readAt: now,
        enabled: firstValueFrom(
          this.adminClient
            .send<{ maintenance_mode?: unknown }>("admin.get_platform_config", {})
            .pipe(timeout(MAINTENANCE_STATE_READ_TIMEOUT_MILLISECONDS)),
        )
          .then((platformConfig) => platformConfig?.maintenance_mode === true)
          // admin-service injoignable : on ne ferme pas la plateforme sur une panne de lecture.
          .catch(() => false),
      };
    }
    return this.cachedState.enabled;
  }

  /** Rôle du demandeur : posé par JwtGuard sur une route protégée, lu dans le jeton sur une route publique. */
  private requesterRole(request: Request): unknown {
    const authenticatedUser = (request as Request & { user?: { role?: unknown } }).user;
    if (authenticatedUser) return authenticatedUser.role;
    const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) return undefined;
    try {
      const payload = this.jwtService.verify<{ role?: unknown }>(token, {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
      });
      return payload.role;
    } catch {
      return undefined;
    }
  }
}
