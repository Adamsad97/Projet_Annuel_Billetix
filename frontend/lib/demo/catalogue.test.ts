import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n/translate";
import { fictionalTickets, findFictionalEvent, searchFictionalEvents } from "./catalogue";

describe("catalogue fictif", () => {
  it("propose huit événements publiés à venir", () => {
    const { data, total } = searchFictionalEvents({});
    expect(total).toBe(8);
    expect(data).toHaveLength(8);
    expect(data.every((event) => event.status === "PUBLISHED" && event.start_date > new Date().toISOString())).toBe(
      true,
    );
  });

  it("filtre la ville, la une et les entrées libres", () => {
    expect(searchFictionalEvents({ city: "lyon" }).data.map((event) => event.slug)).toEqual(["festival-des-quais"]);
    expect(searchFictionalEvents({ featured: true }).total).toBe(4);
    expect(searchFictionalEvents({ max_price: 0 }).total).toBe(2);
  });

  it("retrouve un événement et ses billets par son adresse", () => {
    const event = findFictionalEvent("jazz-a-l-olympia");
    expect(event?.title).toBe("Jazz à l'Olympia");
    expect(fictionalTickets(event!.id)).toHaveLength(2);
    expect(findFictionalEvent("inconnu")).toBeNull();
  });

  it("traduit les textes fictifs en anglais", () => {
    const event = findFictionalEvent("jazz-a-l-olympia");
    expect(translate("en", event!.title)).toBe("Jazz at the Olympia");
    expect(translate("en", event!.description)).not.toBe(event!.description);
    expect(translate("en", "Placement libre")).toBe("General admission");
    expect(translate("en", "Ouverture des portes une heure avant le début.")).toBe(
      "Doors open one hour before the start.",
    );
  });
});
