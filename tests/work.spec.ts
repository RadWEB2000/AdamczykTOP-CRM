import { test, expect } from "@playwright/test";

test("client manager, website stack, task details and checklist", async ({
  page,
}) => {
  const headers = { "X-CRM": "1" };
  await page.goto("/#client/1");
  await expect(page.locator(".client-tasks")).toBeVisible();
  const original = (await (await page.request.get("/api/workspace")).json())
    .clients[0];
  const title = "Przygotowanie klienta " + Date.now();
  let id: number | undefined;
  try {
    await page.locator(".actions").getByLabel("Edytuj").click();
    await page.locator("[name=manager]").selectOption("anna@example.com");
    await page.locator("[name=cms]").fill("WordPress");
    await page.locator("[name=technologies]").fill("PHP, GA4");
    await page.locator("dialog .submit .primary").click();
    await expect(page.locator(".account-manager")).toContainText("Anna Nowak");
    await expect(page.locator(".site-stack span")).toHaveCount(3);
    await page.locator(".actions .primary").click();
    const owner = page.locator("dialog [name=owner]");
    await expect(owner).toHaveValue("anna@example.com");
    await page.locator("dialog [name=client]").selectOption("2");
    await expect(owner).toHaveValue("radek@example.com");
    await page.locator("dialog [name=client]").selectOption("1");
    await expect(owner).toHaveValue("anna@example.com");
    await page.locator(".task-title input").fill(title);
    await page.locator(".work-checks .link").click();
    await page
      .locator(".check-line textarea")
      .fill("Weryfikacja dostępów do hostingu / FTP");
    const saved = page.waitForResponse(
      (r) => r.url().endsWith("/api/tasks") && r.request().method() === "POST",
    );
    await page.locator("dialog .submit .primary").click();
    id = await (await saved).json();
    const row = page.locator(".taskRow").filter({ hasText: title });
    await row.click();
    await expect(owner).toHaveValue("anna@example.com");
    await page
      .getByLabel("Weryfikacja dostępów do hostingu / FTP", { exact: true })
      .check();
    await page
      .getByText("Wykonano", { exact: true })
      .filter({ visible: true })
      .click();
    await page.locator(".check-details textarea").fill("Potwierdzone");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 910 });
      await page.locator(".dialog").evaluate((n) => (n.scrollTop = 0));
      await expect(page.locator(".tracking .timer-button")).toBeInViewport();
      expect(
        await page
          .locator(".dialog")
          .evaluate((n) => n.scrollWidth - n.clientWidth),
      ).toBeLessThan(2);
      await page.screenshot({
        path: "test-results/task-detail-" + width + ".png",
      });
    }
    await owner.selectOption("radek@example.com");
    await page.locator("dialog .submit .primary").click();
    await expect(page.locator("dialog")).toHaveCount(0);
    await row.click();
    await expect(owner).toHaveValue("radek@example.com");
    await expect(page.locator(".check-details textarea")).toHaveValue(
      "Potwierdzone",
    );
  } finally {
    if (id) await page.request.delete("/api/tasks/" + id, { headers });
    await page.request.post("/api/clients", { headers, data: original });
  }
});

test("monthly backlink remainder and manual analytics", async ({ page }) => {
  await page.goto("/#backlinks");
  await page.getByText("Dodaj link").click();
  const portal = "Portal " + Date.now();
  await page.locator("[name=portal]").fill(portal);
  await page.locator("[name=target]").fill("/blog");
  await page.locator("[name=budget]").fill("90.50");
  await page.locator("[name=cost]").fill("100.01");
  await expect(page.locator("dialog .remainder")).toContainText("-9,51");
  await page.locator("dialog .submit .primary").click();
  await page.locator(".seo-filters input[type=search]").fill(portal);
  await expect(page.locator(".seo-filters .remainder")).toContainText("-9,51");
  await page.getByText(portal).click();
  page.once("dialog", (d) => d.accept());
  await page.locator(".danger").click();
  await expect(page.getByText(portal)).toHaveCount(0);
  await page.goto("/#client/1/analytics");
  await page.getByText("Dodaj pomiar").click();
  await page.locator("[name=day]").fill("2046-06-05");
  await page.locator("[name=clicks]").fill("321");
  await page.locator("dialog summary").filter({ hasText: "Ahrefs" }).click();
  await page.locator("[name=dr]").fill("45.3");
  await page.locator("dialog .submit .primary").click();
  await expect(page.locator("tbody")).toContainText("321");
  await page.getByRole("button", { name: "Ahrefs" }).click();
  await expect(page.locator("tbody")).toContainText("45,3");
  await page.getByText("2046-06-05").click();
  page.once("dialog", (d) => d.accept());
  await page.locator(".danger").click();
  await expect(page.getByText("2046-06-05")).toHaveCount(0);
});

test("content brief, character counts and page notes", async ({ page }) => {
  await page.goto("/#client/1/content");
  await page.getByText("Dodaj treść").click();
  await page.locator("[name=title]").fill("Przewodnik");
  await page.locator("[name=metaTitle]").fill("Tytuł");
  await page.locator("[name=status]").selectOption("2");
  await page.locator("[name=keyword]").fill("test");
  await expect(
    page.locator("dialog label").filter({ hasText: "Meta title" }),
  ).toContainText("5");
  await expect(page.locator(".generated").first()).toContainText(
    "Meta title: Tytuł",
  );
  await expect(page.locator(".generated").last()).toContainText(
    "Główne słowo kluczowe: test",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Podstrony").click();
  await page.getByText("Dodaj adresy URL").click();
  const url = "/page-" + Date.now();
  await page.locator("[name=urls]").fill(url);
  await page.locator("dialog .submit .primary").click();
  await page.locator(".record").filter({ hasText: url }).click();
  await page.locator(".check-item textarea").first().fill("Propozycja tytułu");
  await page.locator(".check-item textarea").nth(1).fill("Oryginał");
  await page.getByText("+ Canonical").click();
  await page.locator(".check-item textarea").nth(4).fill("/nowa");
  await expect(page.locator(".generated")).toContainText("Canonical: /nowa");
  await page.locator("dialog .submit .primary").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.locator(".record").filter({ hasText: url }).click();
  await expect(page.locator(".check-item textarea").nth(1)).toHaveValue(
    "Oryginał",
  );
  page.once("dialog", (d) => d.accept());
  await page.locator(".danger").click();
  await expect(page.locator("dialog")).toHaveCount(0);
});
