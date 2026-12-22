import { expect, test } from "@playwright/test";

test("the menu lists the pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation").getByRole("link")).toHaveCount(3);
});
