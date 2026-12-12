import { isSwaggerEnabled } from "./swagger-enabled";

describe("isSwaggerEnabled", () => {
  it("est actif en développement et coupé en production par défaut", () => {
    expect(isSwaggerEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isSwaggerEnabled({})).toBe(true);
    expect(isSwaggerEnabled({ NODE_ENV: "production" })).toBe(false);
  });

  it("suit SWAGGER_ENABLED quand il est renseigné", () => {
    expect(isSwaggerEnabled({ NODE_ENV: "production", SWAGGER_ENABLED: "true" })).toBe(true);
    expect(isSwaggerEnabled({ NODE_ENV: "development", SWAGGER_ENABLED: "false" })).toBe(false);
    expect(isSwaggerEnabled({ NODE_ENV: "production", SWAGGER_ENABLED: " TRUE " })).toBe(true);
  });

  it("ignore une valeur vide ou inconnue et retombe sur la règle par défaut", () => {
    expect(isSwaggerEnabled({ NODE_ENV: "production", SWAGGER_ENABLED: "" })).toBe(false);
    expect(isSwaggerEnabled({ NODE_ENV: "development", SWAGGER_ENABLED: "" })).toBe(true);
  });
});
