import { expect, test } from "@playwright/test";
import { buyer, json, mockApi } from "./support";

test("connexion : une session ouvre l'accueil", async ({ page }) => {
  await mockApi(page, {
    "POST /auth/login": async (route) => {
      await route.fulfill(
        json({
          access_token: "access-test",
          refresh_token: "refresh-test",
          user: buyer,
        }),
      );
    },
  });

  await page.goto("/connexion");
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByRole("textbox", { name: /^Mot de passe/ }).fill("Tempo-Scene-91");
  await page.getByRole("button", { name: "Se connecter →" }).click();

  await expect(page).toHaveURL("/");
});
