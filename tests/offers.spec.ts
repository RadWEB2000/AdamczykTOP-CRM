import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

test("proposal totals, PDF layout, saved records, filters and revisions", async ({
  page,
}) => {
  const label = "E2E " + Date.now();
  const ids = new Set<number>();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", async (r) => {
    if (
      r.url().endsWith("/api/offers") &&
      r.request().method() === "POST" &&
      r.ok()
    )
      ids.add((await r.json()).id);
  });
  await page.goto("/");
  await page.locator(".seo-nav").getByText("Generator ofert").click();
  const form = page.locator(".offer-layout");
  const save = form.getByRole("button", { name: "Zapisz", exact: true });
  const price = form.locator("[name=price]");
  const sheet = page.locator(".offer-sheet");
  try {
    await form.getByLabel("Klient z CRM").selectOption("1");
    await expect(sheet).toContainText("nordichome.pl");
    await form.locator("[name=title]").fill(label);
    page.once("dialog", (dialog) => dialog.dismiss());
    await selectCompany(page, "3mindset");
    await expect(form.locator("[name=title]")).toHaveValue(label);
    await expect(page.locator(".company-switch")).toHaveAccessibleName(
      "Firma · Wszystkie firmy",
    );
    await price.first().fill("1299,99");
    await price.last().fill("750.50");
    await form.locator("[name=quantity]").last().fill("3");
    await expect(sheet.locator("[data-total=once]")).toHaveText("1299,99 zł");
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2251,50 zł",
    );
    await form.getByRole("button", { name: "Treści SEO", exact: true }).click();
    await price.last().fill("300");
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2551,50 zł",
    );
    await form.locator("textarea").fill("Test oferty SEO");
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 980 });
      await page.waitForTimeout(380);
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      if (width === 390) await sheet.scrollIntoViewIfNeeded();
      await page.screenshot({ path: "test-results/crmoffer" + width + ".png" });
    }
    await page.evaluate(() => {
      window.print = () => (document.body.dataset.printed = "yes");
    });
    await page.locator("#print-offer").click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".navbar")).toBeHidden();
    await expect(page.locator(".offer-fields")).toBeHidden();
    await expect(sheet).toBeVisible();
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: "test-results/crmofferPrint.png" });
    const pdf = await page.pdf({ preferCSSPageSize: true });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 1440, height: 890 });
    await save.click();
    await expect(form.locator(".offer-manage")).toBeVisible();
    await page.reload();
    await page.getByText("Zapisane", { exact: true }).click();
    await page.locator("dialog input").fill(label);
    await page
      .locator(".offer-archive button")
      .filter({ hasText: label })
      .click();
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2551,50 zł",
    );
    await price.first().fill("2500");
    await save.click();
    await expect(form.getByText("Zapisano", { exact: true })).toBeVisible();
    await form.getByText("Utwórz kopię").click();
    await expect(form.locator(".offer-manage")).toHaveCount(0);
    await save.click();
    await expect(form.locator(".offer-manage")).toBeVisible();
    await selectCompany(page, "3mindset");
    await page.getByText("Zapisane", { exact: true }).click();
    await page.locator("dialog input").fill(label);
    await expect(page.locator(".offer-archive")).toHaveText("Brak ofert");
    expect(ids.size).toBe(2);
    expect(errors).toEqual([]);
  } finally {
    for (const id of ids) {
      const path = "/api/offers/" + id;
      const data = await (await page.request.get(path)).json();
      if (data.title === label)
        await page.request.delete(path + "?revision=" + data.revision, {
          headers: { "X-CRM": "1" },
        });
    }
  }
});
