import { expect, test } from "@playwright/test";

test("init page renders with Tailwind applied", async ({ page }) => {
  await page.goto("/init");
  await expect(page.getByRole("heading", { name: "위시위 init" })).toBeVisible();

  const items = page.getByTestId("stack-item");
  await expect(items).toHaveCount(6);
  await expect(items.first()).toHaveCSS("background-color", "rgb(30, 29, 27)");
  await expect(page.getByTestId("supabase-status")).toContainText("Supabase client: loaded");
});
