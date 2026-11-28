import { expect, test } from "@playwright/test";
import { agent, json, mockApi, signIn } from "./support";

test("scan : l'agent voit l'événement qui lui est assigné", async ({ page }) => {
  const start = new Date(Date.now() + 60 * 60_000).toISOString();
  const end = new Date(Date.now() + 4 * 60 * 60_000).toISOString();

  await signIn(page, agent);
  await mockApi(page, {
    "GET /tickets/agent/events": async (route) => {
      await route.fulfill(
        json([
          {
            id: "evt-scan",
            title: "Soirée de contrôle",
            status: "PUBLISHED",
            start_date: start,
            end_date: end,
            venue_name: "Salle Pleyel",
            venue_city: "Paris",
            poster_url: null,
            is_hidden: false,
          },
        ]),
      );
    },
  });

  await page.goto("/scan");
  await expect(page.getByRole("button", { name: "Démarrer le scan" })).toBeVisible();
  await expect(page.getByText("Soirée de contrôle")).toBeVisible();
});
