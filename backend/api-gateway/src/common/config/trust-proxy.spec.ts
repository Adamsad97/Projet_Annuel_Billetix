import { parseTrustProxy } from "./trust-proxy";

describe("parseTrustProxy", () => {
  it("ne fait confiance à aucun proxy par défaut (variable absente, vide ou « false »)", () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy("")).toBe(false);
    expect(parseTrustProxy("  ")).toBe(false);
    expect(parseTrustProxy("false")).toBe(false);
    expect(parseTrustProxy("FALSE")).toBe(false);
  });

  it("lit un nombre de proxys de confiance", () => {
    expect(parseTrustProxy("1")).toBe(1);
    expect(parseTrustProxy(" 2 ")).toBe(2);
  });

  it("refuse « true », qui ferait confiance à n'importe quel X-Forwarded-For", () => {
    expect(() => parseTrustProxy("true")).toThrow(/nombre de proxys/);
  });

  it("garde une liste d'adresses ou de sous-réseaux telle quelle", () => {
    expect(parseTrustProxy("loopback, 172.16.0.0/12")).toBe("loopback, 172.16.0.0/12");
  });
});
