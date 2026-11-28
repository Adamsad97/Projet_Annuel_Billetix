import { expect, test } from "@playwright/test";
import { json, mockApi } from "./support";

test("inscription : le compte est créé et l'email reste à vérifier", async ({ page }) => {
  await mockApi(page, {
    "GET /auth/registration-policy": async (route) => {
      await route.fulfill(json({ password_min_length: 12, minimum_age: 18 }));
    },
    "POST /auth/register": async (route) => {
      const body = route.request().postDataJSON() as { email: string; role: string };
      expect(body.email).toBe("camille@example.com");
      expect(body.role).toBe("BUYER");
      await route.fulfill(
        json({
          email_verification_required: true,
          user: { id: "user-new", email: body.email, role: "BUYER" },
        }),
      );
    },
  });

  await page.goto("/inscription");
  await page.getByRole("textbox", { name: "Prénom" }).fill("Camille");
  await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Martin");
  await page.getByLabel("Date de naissance").fill("1990-04-12");
  await page.getByLabel("Email").fill("camille@example.com");
  await page.getByRole("textbox", { name: /^Mot de passe/ }).fill("Tempo-Scene-91");
  await page.getByRole("textbox", { name: /^Confirmer le mot de passe/ }).fill("Tempo-Scene-91");
  await page.getByRole("button", { name: "Créer mon compte →" }).click();

  await expect(page.getByRole("heading", { name: "Compte créé !" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Aller à la connexion →" })).toBeVisible();
});
