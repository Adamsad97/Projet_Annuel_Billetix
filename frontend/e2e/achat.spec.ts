import { expect, test } from "@playwright/test";
import { buyer, json, mockApi, signIn } from "./support";

const order = {
  id: "order-1",
  reference: "CMD-1001",
  status: "CONFIRMED",
  payment_method: "FREE",
  total_amount_ttc: "0",
};

test("achat gratuit : la réservation se confirme sans paiement", async ({ page }) => {
  await signIn(page, buyer);
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "billetix_cart",
      JSON.stringify({
        eventId: "evt-1",
        eventTitle: "Concert gratuit",
        reservationToken: "reserve-1",
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
        lines: [
          {
            ticketCategoryId: "cat-1",
            label: "Entrée",
            unitPrice: 0,
            unitPriceHt: 0,
            quantity: 1,
          },
        ],
      }),
    );
  });

  await mockApi(page, {
    "POST /orders": async (route) => {
      const body = route.request().postDataJSON() as { payment_method: string };
      expect(body.payment_method).toBe("FREE");
      await route.fulfill(json({ order, items: [] }));
    },
    "GET /orders/order-1": async (route) => {
      await route.fulfill(
        json({
          order,
          items: [{ id: "item-1", quantity: 1, ticket_category_name: "Entrée", total_price_ttc: "0" }],
        }),
      );
    },
  });

  await page.goto("/commande");
  await expect(page.getByRole("button", { name: "Confirmer ma réservation" })).toBeVisible();
  await page.getByRole("textbox", { name: "Prénom" }).fill("Camille");
  await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Martin");
  await page.getByLabel("Email").fill(buyer.email);
  await page.getByRole("button", { name: "Confirmer ma réservation" }).click();

  await expect(page).toHaveURL(/\/commande\/confirmation\?order_id=order-1/);
  await expect(page.getByRole("heading", { name: "Réservation confirmée !" })).toBeVisible();
});
