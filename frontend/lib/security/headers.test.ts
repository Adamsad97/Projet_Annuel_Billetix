import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security/headers";

describe("en-têtes de sécurité", () => {
  it("ferme les cadres, les objets et les formulaires tiers", () => {
    const policy = contentSecurityPolicy({ isProduction: false });
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain("https://js.stripe.com");
  });

  it("n'envoie pas HSTS hors production", () => {
    const names = securityHeaders({ isProduction: false }).map((header) => header.key);
    expect(names).not.toContain("Strict-Transport-Security");
    expect(contentSecurityPolicy({ isProduction: false })).not.toContain("upgrade-insecure-requests");
  });

  it("active HSTS et la montée HTTPS en production", () => {
    const headers = securityHeaders({
      isProduction: true,
      apiUrl: "https://api.billetix.fr/api/v1",
      realtimeUrl: "https://realtime.billetix.fr",
    });
    const hsts = headers.find((header) => header.key === "Strict-Transport-Security");
    expect(hsts?.value).toContain("max-age=63072000");
    const csp = headers.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).toContain("https://api.billetix.fr");
    expect(csp).toContain("wss://realtime.billetix.fr");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("autorise les images de l'adresse publique des fichiers", () => {
    const localPolicy = contentSecurityPolicy({ isProduction: false });
    expect(localPolicy).toMatch(/img-src [^;]*http:\/\/localhost:9000/);

    const productionPolicy = contentSecurityPolicy({
      isProduction: true,
      storageUrl: "https://stockage.billetix.fr",
    });
    expect(productionPolicy).toMatch(/img-src [^;]*https:\/\/stockage\.billetix\.fr/);
    expect(productionPolicy).not.toContain("localhost:9000");
  });
});
