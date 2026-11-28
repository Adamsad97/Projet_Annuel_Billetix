import { expect, test } from "@playwright/test";
import { admin, json, mockApi, signIn } from "./support";

test("administration : un événement en attente peut être validé", async ({ page }) => {
  await signIn(page, admin);
  await mockApi(page, {
    "GET /events/categories": async (route) => {
      await route.fulfill(
        json([{ id: "cat-1", code: "CONCERT", label: "Concert", emoji: "🎵", display_order: 1, is_active: true }]),
      );
    },
    "GET /admin/events/pending": async (route) => {
      await route.fulfill(
        json([
          {
            id: "evt-pending",
            title: "Festival à valider",
            category: "CONCERT",
            organizer_name: "Studio Nord",
            validation_requested_at: "2026-11-01T10:00:00.000Z",
            created_at: "2026-11-01T10:00:00.000Z",
            is_overdue: false,
            is_non_profit: false,
          },
        ]),
      );
    },
    "POST /admin/events/evt-pending/approve": async (route) => {
      await route.fulfill(json({ id: "evt-pending", status: "PUBLISHED" }));
    },
  });

  await page.goto("/admin/validation");
  await expect(page.getByRole("heading", { name: "Validation des événements" })).toBeVisible();
  await expect(page.getByText("Festival à valider")).toBeVisible();

  await page.getByRole("button", { name: "✓ Valider" }).click();
  await expect(page.getByRole("heading", { name: "Valider cet événement ?" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "✓ Valider" }).click();

  await expect(page.getByText("Festival à valider")).toHaveCount(0);
});
