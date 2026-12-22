import { test, expect } from "@playwright/test";

test("sidebar content uses the client plan and respects the firm filter", async ({
  page,
}) => {
  const title = "SEO test " + Date.now();
  await page.goto("/");
  await page.locator(".seo-nav").getByText("Content").click();
  await page.getByText("Dodaj treść").click();
  await page.locator("dialog .seo-client").selectOption("1");
  await page.locator("dialog input[name=title]").fill(title);
  await page.locator("dialog .primary").click();
  const row = page.locator(".seo-row").filter({ hasText: title });
  await expect(row).toContainText("Nordic Home");
  await page.locator(".company-switch select").selectOption("3mindset");
  await expect(page.locator('.seo-client option[value="1"]')).toHaveCount(0);
  await expect(row).toHaveCount(0);
  await page.locator(".company-switch select").selectOption("");
  await row.locator(".seo-account").click();
  await expect(page).toHaveURL(/#client\/1\/content$/);
  await page.getByText(title).click();
  page.once("dialog", (d) => d.accept());
  await page.locator("dialog .danger").click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test("manual backlinks are editable and filterable", async ({ page }) => {
  const source = "https://publisher.example/" + Date.now();
  await page.goto("/#backlinks");
  await page.getByText("Dodaj link").click();
  await page.locator("dialog .seo-client").selectOption("1");
  await page.locator("input[name=source]").fill(source);
  await page.locator("input[name=target]").fill("/blog");
  await page.locator("input[name=anchor]").fill("Poradnik");
  await page.locator("dialog .primary").click();
  const row = page.locator(".seo-row").filter({ hasText: source });
  await expect(row).toContainText("https://nordichome.pl/blog");
  await row.locator(".seo-title").click();
  await page.locator("select[name=status]").selectOption("2");
  await page.locator("dialog .primary").click();
  await expect(row).toContainText("Opublikowane");
  await page.locator(".seo-stages").getByText("Utracone").click();
  await expect(row).toHaveCount(0);
  await page.locator(".seo-stages").getByText("Wszystkie").click();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(row).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: "test-results/crmseo" + width + ".png" });
    expect
      .soft(await page.evaluate(() => document.body.scrollWidth))
      .toBe(width);
  }
  await row.locator(".seo-title").click();
  page.once("dialog", (d) => d.accept());
  await page.locator("dialog .danger").click();
  await expect(row).toHaveCount(0);
});

test("SEO tools: preview, shortcuts and keyword cleanup", async ({ page }) => {
  await page.goto("/#tools");
  await expect(page.locator(".shortcuts a")).toHaveCount(8);
  await page.getByLabel("Meta title").fill("Test title");
  await expect(page.locator(".snippet")).toContainText("Test title");
  await page.getByText("Lista fraz").click();
  await page
    .locator(".seo-panel:visible textarea")
    .first()
    .fill("SEO  lokalne\nseo lokalne\n audyty");
  await page.getByRole("checkbox").check();
  await expect(page.locator(".seo-panel:visible textarea").last()).toHaveValue(
    "audyty\nSEO lokalne",
  );
  await page.locator(".user").click();
  await page.getByText("Wyloguj się").click();
  await page.getByText("Demo · Klient").click();
  await expect(page.locator(".thread")).toBeVisible();
  await expect(page.locator(".seo-nav")).toHaveCount(0);
});
