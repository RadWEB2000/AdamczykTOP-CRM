import { test, expect } from "@playwright/test";

const stages = [
  "Zaplanowane",
  "Do zlecenia",
  "W trakcie",
  "Do akceptacji",
  "Do poprawy",
  "Zrealizowane",
  "Zamknięte",
];

test("seven stages, horizontal navigation, closed task and dashboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/#board");
  const columns = page.locator(".column");
  const board = page.locator(".board");
  await expect(columns.locator(".column-heading strong")).toHaveText(stages);
  await page.getByRole("button", { name: "Następna kolumna" }).click();
  await expect
    .poll(() => board.evaluate((n) => n.scrollLeft))
    .toBeGreaterThan(100);
  const closed = columns.last();
  await closed.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/crmkanban-end.png" });
  await closed.locator(".add-ticket").click();
  await expect(page.locator("select[name=status] option")).toHaveText(stages);
  await expect(page.locator("select[name=status]")).toHaveValue("6");
  const title = "Closed " + Date.now();
  await page.locator("dialog input").first().fill(title);
  await page.locator("dialog .primary").click();
  await expect(closed.getByText(title)).toBeVisible();
  await page.locator('nav button[title^="Przegląd"]').click();
  await page.getByRole("button", { name: "Wyniki SEO" }).click();
  await expect(page.locator(".keys button")).toHaveCount(7);
  await page.locator(".keys button").filter({ hasText: "Zamknięte" }).click();
  await expect(columns).toHaveCount(1);
  await columns.getByText(title).click();
  await expect(page.locator("select[name=status]")).toHaveValue("6");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("dialog .danger").click();
  await expect(columns.getByText(title)).toHaveCount(0);
  await page.getByText("Wszystkie statusy").click();
  await expect(columns).toHaveCount(7);
});
