import { test, expect } from "@playwright/test";

test("release marker follows the current version and account across tabs", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const button = page.locator(".version-button");
  const dot = button.locator("i");
  await expect(button).toContainText(/Wersja\d+\.\d+\.\d+/);
  const version = await button.locator("b").innerText();
  await expect(dot).toBeVisible();
  const second = await context.newPage();
  await second.goto("/#board");
  await expect(second.locator(".version-button i")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.screenshot({
    path: "test-results/release-footer.png",
    animations: "disabled",
  });
  await button.click();
  await expect(page.locator("dialog h2")).toHaveText("Lista zmian");
  await expect(page.locator("dialog h3").first()).toContainText(version);
  await expect(page.locator(".changelog li").first()).toBeVisible();
  await expect(second.locator(".version-button i")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/release-dialog.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(button).toBeVisible();
  await expect(dot).toHaveCount(0);
  await page.evaluate(() =>
    localStorage.setItem("crm.releases.seen.radek@example.com", "0.9.9"),
  );
  await page.reload();
  await page.getByLabel("Sidebar").click();
  await expect(dot).toBeVisible();
  await expect(button.locator("b")).toBeVisible();
  await button.click();
  await expect(dot).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.request.post("/api/login", {
    headers: { "X-CRM": "1" },
    data: { credential: "julia@example.com" },
  });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.reload();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(dot).toBeInViewport();
  await button.click();
  await expect(page.locator(".changelog")).toBeVisible();
  await expect(page.locator(".changelog")).not.toContainText("budżetu");
  await page.screenshot({
    path: "test-results/release-mobile.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(page.locator(".app")).not.toHaveClass(/mobile/);
});
