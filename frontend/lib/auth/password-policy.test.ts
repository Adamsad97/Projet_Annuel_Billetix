import { describe, expect, it } from "vitest";
import { containsPersonalInfo, evaluatePassword } from "@/lib/auth/password-policy";

const STRONG = "Tempo-Scene-91";

describe("politique de mot de passe", () => {
  it("accepte un mot de passe qui respecte toutes les règles", () => {
    const rules = evaluatePassword(STRONG, 12);
    expect(rules.every((rule) => rule.ok)).toBe(true);
  });

  it("refuse un mot de passe trop court, sans majuscule ni chiffre", () => {
    const byId = Object.fromEntries(evaluatePassword("tempo", 12).map((rule) => [rule.id, rule.ok]));
    expect(byId.length).toBe(false);
    expect(byId.upper).toBe(false);
    expect(byId.digit).toBe(false);
    expect(byId.special).toBe(false);
  });

  it("détecte le prénom, le nom et la date de naissance", () => {
    const person = { firstName: "Éloïse", lastName: "Martin", birthDate: "1990-05-02" };
    expect(containsPersonalInfo("Eloise-Scene-91", person)).toBe(true);
    expect(containsPersonalInfo("Tempo-Martin-91", person)).toBe(true);
    expect(containsPersonalInfo("Tempo-Scene-02051990", person)).toBe(true);
    expect(containsPersonalInfo(STRONG, person)).toBe(false);
  });
});
