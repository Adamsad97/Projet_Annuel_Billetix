import { describe, expect, it } from "vitest";
import { isPageOpenDuringMaintenance, readMaintenanceState, remainingUntil } from "./maintenance";

describe("readMaintenanceState", () => {
  it("lit l'état publié par l'API", () => {
    expect(
      readMaintenanceState({
        maintenance_mode: true,
        maintenance_message: "  Mise à jour des paiements.  ",
        maintenance_end_at: "2026-12-31T18:00:00.000Z",
      }),
    ).toEqual({ enabled: true, message: "Mise à jour des paiements.", endAt: "2026-12-31T18:00:00.000Z" });
  });

  it("considère la maintenance inactive sans réglages ou avec une valeur inconnue", () => {
    expect(readMaintenanceState(null).enabled).toBe(false);
    expect(readMaintenanceState({ maintenance_mode: "oui" }).enabled).toBe(false);
  });

  it("ignore une date de retour illisible", () => {
    expect(readMaintenanceState({ maintenance_mode: true, maintenance_end_at: "prochainement" }).endAt).toBeNull();
  });
});

describe("isPageOpenDuringMaintenance", () => {
  it("laisse ouvertes la connexion et l'administration", () => {
    expect(isPageOpenDuringMaintenance("/connexion")).toBe(true);
    expect(isPageOpenDuringMaintenance("/admin/parametres")).toBe(true);
    expect(isPageOpenDuringMaintenance("/auth/callback")).toBe(true);
  });

  it("ferme le reste du site", () => {
    expect(isPageOpenDuringMaintenance("/")).toBe(false);
    expect(isPageOpenDuringMaintenance("/evenements")).toBe(false);
    expect(isPageOpenDuringMaintenance("/administration")).toBe(false);
  });
});

describe("remainingUntil", () => {
  const now = Date.parse("2026-12-31T12:00:00.000Z");

  it("découpe le temps restant en jours, heures et minutes", () => {
    expect(remainingUntil("2027-01-01T14:30:00.000Z", now)).toEqual({ days: 1, hours: 2, minutes: 30 });
  });

  it("arrondit à la minute supérieure", () => {
    expect(remainingUntil("2026-12-31T12:00:20.000Z", now)).toEqual({ days: 0, hours: 0, minutes: 1 });
  });

  it("renvoie null une fois l'heure passée", () => {
    expect(remainingUntil("2026-12-31T11:00:00.000Z", now)).toBeNull();
  });
});
