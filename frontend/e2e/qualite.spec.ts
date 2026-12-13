import { expect, test } from "@playwright/test";

test("l'accueil envoie les en-têtes de sécurité et le lien d'évitement", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["strict-transport-security"]).toBeUndefined();

  const skip = page.getByRole("link", { name: "Aller au contenu" });
  await skip.focus();
  await expect(skip).toBeFocused();
  await skip.click();
  await expect(page.locator("#contenu")).toBeFocused();
});
