import { test, expect } from "@playwright/test";

test("report preview, archive, publishing and editing", async ({ page }) => {
  const root = "/api/projects/12/reports";
  const url =
    "https://lookerstudio.google.com/embed/reporting/test-" +
    Date.now() +
    "/page/p_123";
  await page.route("https://lookerstudio.google.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Preview test</p>" }),
  );
  await page.goto("/#client/12");
  const box = page.locator(".seo-report");
  const period = box.locator("select");
  await expect(period.locator("option")).toHaveCount(3);
  const latest = await period.inputValue();
  const cover = box.locator(".sample-sheet");
  await expect(cover).toContainText("surfhouse.es");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 970 });
    await page.waitForTimeout(450);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    if (width === 390) await box.scrollIntoViewIfNeeded();
    await page.screenshot({ path: "test-results/crmreport" + width + ".png" });
  }
  await period.selectOption({ index: 1 });
  await expect(period).not.toHaveValue(latest);
  await box.getByLabel("Następna strona").click();
  await expect(cover).toContainText("Google Search Console");
  await box.getByLabel("Powiększ raport").click();
  await expect(page.locator("dialog .report-expanded")).toContainText(
    "Google Search Console",
  );
  await page.keyboard.press("Escape");
  const submit = page.locator("dialog .submit .primary");
  try {
    await box.getByLabel("Dodaj raport").click();
    await page.locator("dialog input[type=month]").fill(latest);
    await page.locator("dialog input[type=url]").fill(url);
    await submit.click();
    await expect(box.frameLocator("iframe").locator("p")).toHaveText(
      "Preview test",
    );
    await box.getByLabel("Powiększ raport").click();
    await expect(
      page.locator("iframe:fullscreen,dialog .report-expanded iframe"),
    ).toBeVisible();
    if (await page.evaluate(() => !!document.fullscreenElement))
      await page.evaluate(() => document.exitFullscreen());
    else await page.keyboard.press("Escape");
    await page.reload();
    await expect(box.locator("iframe")).toHaveAttribute("src", url);
    await expect(box.locator("a")).toHaveAttribute(
      "href",
      url.replace("/embed/", "/"),
    );
    await box.getByLabel("Edytuj raport").click();
    await page.locator("dialog input[type=url]").fill(url + "a");
    await submit.click();
    await expect(box.locator("iframe")).toHaveAttribute("src", url + "a");
    await box.getByLabel("Edytuj raport").click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator("dialog .danger").click();
    await expect(cover).toBeVisible();
  } finally {
    const rows = await (await page.request.get(root)).json();
    for (const row of rows)
      if (row.url === url || row.url === url + "a") {
        await page.request.delete(
          root + "/" + row.id + "?revision=" + row.revision,
          { headers: { "X-CRM": "1" } },
        );
      }
  }
});
