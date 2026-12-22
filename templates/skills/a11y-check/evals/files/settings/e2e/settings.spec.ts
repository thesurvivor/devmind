import { expect, test } from "@playwright/test";

test("saving shows a confirmation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText("Kaydedildi")).toBeVisible();
});
