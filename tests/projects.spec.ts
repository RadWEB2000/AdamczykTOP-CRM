import { test, expect } from "@playwright/test";

test("independent GSC and GA charts, tool links and responsive layout", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#client/1");
  const gsc = page.locator(".source-chart.gsc"),
    ga = page.locator(".source-chart.ga");
  await expect(gsc.locator("button")).toHaveCount(4);
  await expect(ga.locator("button")).toHaveCount(2);
  await expect(page.locator(".shortcuts a")).toHaveCount(8);
  await page.locator(".shortcuts button").click();
  await expect(page.locator("dialog input[type=url]")).toHaveCount(8);
  await page.keyboard.press("Escape");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 1080 });
    await page.waitForTimeout(600);
    expect
      .soft(await page.evaluate(() => document.body.scrollWidth))
      .toBe(width);
    await page.screenshot({ path: "test-results/crmclient" + width + ".png" });
  }
  await gsc.getByRole("button", { name: "Średni CTR" }).click();
  await gsc.getByRole("button", { name: "Średnia pozycja" }).click();
  await expect(gsc.locator(".line path")).toHaveCount(4);
  await expect(ga.locator(".line path")).toHaveCount(2);
  await ga.locator("button").first().click();
  await expect(ga.locator(".line path")).toHaveCount(1);
  await page.getByLabel("Days").selectOption("7");
  await gsc.locator(".plot").hover();
  await expect(gsc.locator(".tip div")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("content plan: compose, change status, filter and remove", async ({
  page,
}) => {
  const title = "Plan " + Date.now();
  await page.goto("/#client/1");
  await page.getByRole("button", { name: "Plan treści" }).click();
  await page.getByRole("button", { name: "Dodaj treść" }).click();
  await page.locator("input[name=title]").fill(title);
  await page.locator("input[name=target]").fill("/blog");
  await page.locator("textarea[name=body]").fill("Treść testowa");
  await page.locator("dialog .submit .primary").click();
  await page.locator(".record").filter({ hasText: title }).click();
  await expect(page.locator("textarea[name=body]")).toHaveValue(
    "Treść testowa",
  );
  await page.locator("dialog select").selectOption("2");
  await page.locator("dialog .submit .primary").click();
  await page.locator(".tools select").selectOption("2");
  const row = page.locator(".record").filter({ hasText: title });
  await expect(row).toContainText("Napisane");
  await row.click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("dialog .danger").click();
  await expect(row).toHaveCount(0);
});

test("manual URL import, SEO changes, page comment and cleanup", async ({
  page,
}) => {
  const path = "/test-" + Date.now();
  await page.goto("/#client/1");
  await page.getByRole("button", { name: "Podstrony" }).click();
  await page.getByRole("button", { name: "Dodaj adresy URL" }).click();
  await page.locator("textarea[name=urls]").fill(path + "\n" + path);
  await page.locator("dialog .submit .primary").click();
  await expect(page.getByRole("status")).toContainText("duplikaty 1");
  const row = page.locator(".record").filter({ hasText: path });
  await row.click();
  await page.locator(".check-item textarea").first().fill("Title SEO");
  await page.getByRole("checkbox", { name: "Meta title" }).check();
  await page.getByRole("button", { name: "Dodaj optymalizację" }).click();
  await page
    .locator(".check-item input:not([type=checkbox])")
    .last()
    .fill("Linkowanie wewnętrzne");
  await page.locator(".url-thread input").fill("Test uwag");
  await page.locator(".url-thread button").click();
  await expect(page.locator(".url-thread article")).toContainText("Test uwag");
  await page.locator("dialog .submit .primary").click();
  await expect(row).toContainText("1/3");
  await page.reload();
  await row.click();
  await expect(
    page.getByRole("checkbox", { name: "Meta title" }),
  ).toBeChecked();
  await expect(page.locator(".check-item textarea").first()).toHaveValue(
    "Title SEO",
  );
  await expect(page.locator(".url-thread article")).toContainText("Test uwag");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("dialog .danger").click();
  await expect(row).toHaveCount(0);
});
