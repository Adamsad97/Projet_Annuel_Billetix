import { ExecutionContext, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { ClientProxy } from "@nestjs/microservices";
import { of, throwError } from "rxjs";
import { MaintenanceGuard } from "./maintenance.guard";
import { isOpenDuringMaintenance } from "./maintenance-routes";

describe("isOpenDuringMaintenance", () => {
  it("garde ouvertes la santé, les réglages publics, la connexion et le webhook Stripe", () => {
    expect(isOpenDuringMaintenance("/health")).toBe(true);
    expect(isOpenDuringMaintenance("/api/v1/platform/settings")).toBe(true);
    expect(isOpenDuringMaintenance("/api/v1/auth/login")).toBe(true);
    expect(isOpenDuringMaintenance("/api/v1/auth/refresh")).toBe(true);
    expect(isOpenDuringMaintenance("/api/v1/payments/webhook/stripe")).toBe(true);
  });

  it("ferme l'inscription et le reste de l'API", () => {
    expect(isOpenDuringMaintenance("/api/v1/auth/register")).toBe(false);
    expect(isOpenDuringMaintenance("/api/v1/auth/register/")).toBe(false);
    expect(isOpenDuringMaintenance("/api/v1/events")).toBe(false);
    expect(isOpenDuringMaintenance("/api/v1/orders")).toBe(false);
    expect(isOpenDuringMaintenance("/api/v1/authority")).toBe(false);
  });
});

describe("MaintenanceGuard", () => {
  let send: jest.Mock;
  let verify: jest.Mock;
  let guard: MaintenanceGuard;

  function makeContext(path: string, options: { user?: { role: string }; authorization?: string } = {}) {
    const request = { path, user: options.user, headers: { authorization: options.authorization } };
    return {
      getType: () => "http",
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    send = jest.fn().mockReturnValue(of({ maintenance_mode: true }));
    verify = jest.fn();
    guard = new MaintenanceGuard(
      { send } as unknown as ClientProxy,
      { verify } as unknown as JwtService,
      { get: () => "secret" } as unknown as ConfigService,
    );
  });

  it("laisse tout passer hors maintenance", async () => {
    send.mockReturnValue(of({ maintenance_mode: false }));
    await expect(guard.canActivate(makeContext("/api/v1/events", { user: { role: "BUYER" } }))).resolves.toBe(true);
  });

  it("refuse en 503 un acheteur pendant la maintenance", async () => {
    await expect(guard.canActivate(makeContext("/api/v1/events", { user: { role: "BUYER" } }))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("refuse un visiteur anonyme pendant la maintenance", async () => {
    await expect(guard.canActivate(makeContext("/api/v1/events"))).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("laisse passer un admin authentifié", async () => {
    await expect(
      guard.canActivate(makeContext("/api/v1/admin/users", { user: { role: "SUPER_ADMIN" } })),
    ).resolves.toBe(true);
  });

  it("reconnaît un admin par son jeton sur une route publique", async () => {
    verify.mockReturnValue({ role: "ADMIN" });
    await expect(guard.canActivate(makeContext("/api/v1/events", { authorization: "Bearer jeton" }))).resolves.toBe(
      true,
    );
  });

  it("refuse un jeton invalide comme un visiteur anonyme", async () => {
    verify.mockImplementation(() => {
      throw new Error("invalide");
    });
    await expect(
      guard.canActivate(makeContext("/api/v1/events", { authorization: "Bearer faux" })),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("laisse la connexion ouverte sans lire l'état", async () => {
    await expect(guard.canActivate(makeContext("/api/v1/auth/login"))).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it("ne ferme pas la plateforme si admin-service ne répond pas", async () => {
    send.mockReturnValue(throwError(() => new Error("injoignable")));
    await expect(guard.canActivate(makeContext("/api/v1/events"))).resolves.toBe(true);
  });

  it("réutilise l'état lu pendant quelques secondes", async () => {
    send.mockReturnValue(of({ maintenance_mode: false }));
    await guard.canActivate(makeContext("/api/v1/events"));
    await guard.canActivate(makeContext("/api/v1/orders"));
    expect(send).toHaveBeenCalledTimes(1);
  });
});
