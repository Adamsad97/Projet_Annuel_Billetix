import { describe, expect, it } from "vitest";
import { hasEventStarted } from "./has-started";

const referenceTime = new Date("2026-12-12T20:00:00Z").getTime();

describe("hasEventStarted", () => {
  it("considère commencé un événement dont la date de début est passée", () => {
    expect(hasEventStarted({ status: "PUBLISHED", start_date: "2026-12-12T19:00:00Z" }, referenceTime)).toBe(true);
  });

  it("considère à venir un événement dont la date de début est future", () => {
    expect(hasEventStarted({ status: "PUBLISHED", start_date: "2026-12-13T19:00:00Z" }, referenceTime)).toBe(false);
  });

  it("ne considère jamais commencé un événement reporté sans nouvelle date", () => {
    expect(hasEventStarted({ status: "POSTPONED", start_date: "2026-11-01T19:00:00Z" }, referenceTime)).toBe(false);
  });
});
