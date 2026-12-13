import { describe, expect, it } from "vitest";
import { PRIVATE_PREFIXES, PUBLIC_PATHS } from "@/lib/seo/routes";

describe("routes indexables", () => {
  it("ne met aucune page publique sous un préfixe privé", () => {
    for (const path of PUBLIC_PATHS) {
      const blocked = PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
      expect(blocked, path).toBe(false);
    }
  });

  it("retire le back-office, le scan et le tunnel d'achat du crawl", () => {
    expect(PRIVATE_PREFIXES).toEqual(expect.arrayContaining(["/admin", "/scan", "/commande"]));
  });
});
