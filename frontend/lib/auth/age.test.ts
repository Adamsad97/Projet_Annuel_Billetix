import { describe, expect, it } from "vitest";
import { ageInYears, underageMessage } from "@/lib/auth/age";

describe("âge minimum", () => {
  const today = new Date(2026, 10, 28);

  it("compte les années révolues, anniversaire non atteint compris", () => {
    expect(ageInYears("2000-11-28", today)).toBe(26);
    expect(ageInYears("2000-11-29", today)).toBe(25);
  });

  it("réserve l'inscription aux personnes majeures quand le seuil est 18", () => {
    expect(underageMessage(18)).toContain("18");
    expect(underageMessage(18)).toContain("majeures");
    expect(underageMessage(16)).toContain("16");
    expect(underageMessage(16)).not.toContain("majeures");
  });
});
