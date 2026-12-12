import { Request } from "express";
import { clientIp } from "./access-log";

const buildRequest = (ip: string | undefined, forwardedFor?: string) =>
  ({ ip, headers: forwardedFor ? { "x-forwarded-for": forwardedFor } : {} }) as unknown as Request;

describe("clientIp", () => {
  it("prend l'IP résolue par Express (qui applique TRUST_PROXY)", () => {
    expect(clientIp(buildRequest("198.51.100.7"))).toBe("198.51.100.7");
  });

  it("ignore un X-Forwarded-For que le client aurait écrit lui-même", () => {
    expect(clientIp(buildRequest("198.51.100.7", "203.0.113.66"))).toBe("198.51.100.7");
  });

  it("renvoie null quand l'IP est inconnue", () => {
    expect(clientIp(buildRequest(undefined))).toBeNull();
  });
});
