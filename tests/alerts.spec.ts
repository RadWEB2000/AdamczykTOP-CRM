import { test, expect } from "@playwright/test";

test("notifications clear at once without touching tasks", async ({ page }) => {
  await page.goto("/#board");
  const bell = page.locator(".bell");
  await expect(bell.locator("i")).toBeVisible();
  const tasks = async () =>
    (await (await page.request.get("/api/workspace")).json()).tasks;
  const before = await tasks();
  await bell.click();
  const rows = page.locator("dialog .taskRow");
  await expect(rows.first()).toBeVisible();
  const box = await page.locator(".clear-alerts").boundingBox();
  expect(box!.height).toBeGreaterThan(34);
  await page.screenshot({ path: "test-results/alerts.png" });
  await page.getByRole("button", { name: "Wyczyść powiadomienia" }).click();
  await expect(rows).toHaveCount(0);
  await expect(page.locator("dialog")).toContainText("Brak powiadomień");
  await expect(bell.locator("i")).toHaveCount(0);
  expect(await tasks()).toEqual(before);

  await page.reload();
  await bell.click();
  await expect(page.locator("dialog")).toContainText("Brak powiadomień");
  await page.keyboard.press("Escape");

  // Reminders cleared ahead of time return once the deadline arrives.
  const date = new Date();
  date.setDate(date.getDate() + 60);
  await page.clock.setFixedTime(date);
  await page.reload();
  await expect(bell.locator("i")).toBeVisible();
});
