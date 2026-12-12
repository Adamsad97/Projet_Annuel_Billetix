import { pickPublicSettings } from "./public-settings";

describe("pickPublicSettings", () => {
  it("ne garde que les réglages de la liste blanche", () => {
    const config = {
      list_page_size: 5,
      platform_iban: "FR76 0000 0000 0000",
      commission_standard_percent: 10,
      password_min_length: 12,
    };
    expect(pickPublicSettings(config)).toEqual({ list_page_size: 5 });
  });

  it("renvoie un objet vide si la configuration est absente", () => {
    expect(pickPublicSettings(null)).toEqual({});
    expect(pickPublicSettings({})).toEqual({});
  });
});
