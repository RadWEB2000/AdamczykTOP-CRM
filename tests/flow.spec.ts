import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

test("task, template, Kanban and persistence", async ({ page }) => {
  await page.goto("/");
  await page.locator(".client-preview button").first().click();
  await expect(page.locator("h1")).toHaveText("Nordic Home");
  await page.getByRole("button", { name: "Nowe zadanie" }).click();
  await expect(page.locator("dialog select[name=client]")).toHaveValue("1");
  await page
    .locator("dialog select")
    .first()
    .selectOption({ label: "Raport miesięczny" });
  await expect(page.locator("dialog textarea")).toHaveValue(/Porównaj ruch/);
  const title = "E2E " + Date.now();
  await page.locator("dialog input").first().fill(title);
  await page.locator("dialog .primary").click();
  await expect(page.getByText(title)).toBeVisible();
  await page.locator("nav button").nth(2).click();
  const ticket = page.locator(".ticket").filter({ hasText: title });
  await ticket.dragTo(page.locator(".column").nth(1).locator(".split").first());
  await expect(page.locator(".column").nth(1).getByText(title)).toBeVisible();
  await page.reload();
  await page.getByText(title).click();
  await expect(page.locator("dialog select[name=status]")).toHaveValue("4");
  page.once("dialog", (d) => d.accept());
  await page.locator("dialog .danger").click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test("client portal, language, company and login", async ({ page }) => {
  await page.goto("/");
  await selectCompany(page, "3mindset");
  await page.locator(".personal-clients .link").click();
  await expect(page.locator(".client-preview button")).toHaveCount(4);
  await page.locator(".client-preview button").first().click();
  await page.locator(".user").click();
  await page.locator("dialog select").selectOption("es");
  await page.getByRole("button", { name: "Salir" }).click();
  await page.getByRole("button", { name: "Demo · Cliente" }).click();
  await expect(page.locator("h1")).toHaveText("Nordic Home");
  await expect(page.locator(".source-chart")).toHaveCount(2);
  await expect(page.locator(".series-options button")).toHaveCount(6);
  await expect(page.locator(".company-switch")).toHaveCount(0);
  await expect(page.locator(".actions .primary")).toHaveCount(0);
  await expect(page.locator(".seo-report .report-view")).toBeVisible();
  await expect(page.locator(".seo-report .split button")).toHaveCount(1);
  await expect(page.locator(".thread")).toBeVisible();
});

test("knowledge base and search", async ({ page }) => {
  await page.goto("/");
  await page.locator("nav").getByText("Baza wiedzy").click();
  await page.getByRole("button", { name: "Nowa strona" }).click();
  const title = "KB " + Date.now();
  await page.locator("input[name=title]").fill(title);
  await page.locator("#editor").fill("## Test");
  await page.getByText("Podgląd").click();
  await expect(page.locator("dialog .prose h2")).toHaveText("Test");
  await page.locator("dialog .primary").click();
  await expect(page.locator(".article .split h2")).toHaveText(title);
  await page.keyboard.press("Control+k");
  await page.locator("dialog input").fill(title);
  await page.locator("dialog .result").first().click();
  await page.locator(".article .circle").click();
  page.once("dialog", (d) => d.accept());
  await page.locator("dialog .danger").click();
  await expect(page.locator(".article .split h2")).not.toHaveText(title);
});
