import { test, expect } from "@playwright/test";
test("dashboard", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".graph")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1280, 1024, 390]) {
    await page.setViewportSize({ width, height: 960 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: "test-results/crm" + width + ".png" });
    expect
      .soft(await page.evaluate(() => document.body.scrollWidth))
      .toBe(width);
  }
  expect(errors).toEqual([]);
});
