import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

for (const kind of ["content", "backlinks"]) {
  test(
    kind + " groups clients by company and offers seven stages",
    async ({ page }) => {
      await page.goto("/#" + kind);
      const filter = page.locator(".seo-filters .seo-client");
      const tabs = page.locator(".seo-list .firm-tabs");
      await expect(tabs.locator(".firm-mark")).toHaveCount(3);
      await expect(filter.locator("optgroup")).toHaveCount(3);
      await expect(page.locator(".seo-stages .stage-dot")).toHaveCount(7);
      await filter.selectOption("1");
      await tabs.getByText("3mindset").click();
      await expect(filter).toHaveValue("0");
      await expect(filter.locator("optgroup")).toHaveCount(1);
      await expect(
        filter.locator('optgroup[label="3mindset"] option'),
      ).toHaveCount(4);
      await expect(page.locator(".company-switch")).toHaveAccessibleName(
        "Firma · 3mindset",
      );
      await page.locator("header .primary").click();
      await expect(page.locator("dialog .seo-client optgroup")).toHaveCount(1);
      await expect(page.locator("dialog .seo-client option")).toHaveCount(4);
      await expect(
        page.locator("dialog select[name=status] option"),
      ).toHaveCount(7);
      await page.keyboard.press("Escape");
      await selectCompany(page, "Wszystkie firmy");
      await expect(tabs.getByText("Wszystkie firmy")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.locator("header .primary").click();
      await expect(page.locator("dialog .seo-client optgroup")).toHaveCount(3);
      await page.keyboard.press("Escape");
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({
          path: "test-results/" + kind + "-groups" + width + ".png",
          animations: "disabled",
        });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
          width,
        );
      }
    },
  );
}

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
  await selectCompany(page, "3mindset");
  await expect(page.locator('.seo-client option[value="1"]')).toHaveCount(0);
  await expect(row).toHaveCount(0);
  await selectCompany(page, "Wszystkie firmy");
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
