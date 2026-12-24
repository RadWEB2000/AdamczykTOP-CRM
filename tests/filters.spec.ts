import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

test("company logos in the filter and client list stay in sync", async ({
  page,
}) => {
  await page.goto("/#clients");
  const trigger = page.locator(".company-switch");
  const list = page.getByRole("listbox", { name: "Firma" });
  const cells = page.locator(".client-company");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 840 });
    await trigger.click();
    for (const name of ["Adamczyk.TOP", "3mindset", "Baltic Digital"]) {
      const option = list.getByRole("option", { name, exact: true });
      await expect(option.locator(".firm-mark")).toBeVisible();
      await expect(
        cells.locator(`[data-company="${name}"]`).first(),
      ).toBeVisible();
    }
    await expect
      .poll(() =>
        page
          .locator(".firm-mark img")
          .evaluateAll((logos) =>
            logos.every(
              (img) => img instanceof HTMLImageElement && img.naturalWidth > 0,
            ),
          ),
      )
      .toBe(true);
    await page.screenshot({
      path: "test-results/company" + width + ".png",
      animations: "disabled",
    });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.keyboard.press("End");
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(trigger).toHaveAccessibleName("Firma · Wszystkie firmy");
  }
  await trigger.press("ArrowDown");
  await trigger.press("Enter");
  await expect(trigger.locator('[data-company="Adamczyk.TOP"]')).toBeVisible();
  await expect(cells).toHaveCount(4);
  await expect(cells.locator('[data-company="Adamczyk.TOP"]')).toHaveCount(4);
  await trigger.click();
  // The open list covers the header, so click the empty page margin.
  await page.mouse.click(4, 700);
  await expect(list).toBeHidden();
});

test("company and Me Mode work together across navigation and reloads", async ({
  page,
}) => {
  await page.goto("/#board");
  const board = page.locator(".board");
  const firm = page.locator(".company-switch");
  const tab = page.locator(".firm-tabs");
  const mine = page.getByRole("button", { name: "Tylko moje" });
  await expect(board).toBeVisible();
  await expect(page.locator(".navbar .user")).toBeVisible();
  await expect(page.locator(".navbar .search")).toBeVisible();
  await expect(page.locator("aside .user")).toHaveCount(0);
  const workspace = await (await page.request.get("/api/workspace")).json();
  const email = (await (await page.request.get("/api/session")).json()).user
    .email;
  const count = (company: string, me: boolean) => {
    const ids = new Set(
      workspace.clients
        .filter((c) => !company || c.company === company)
        .map((c) => c.id),
    );
    return workspace.tasks.filter(
      (k) => ids.has(k.client) && (!me || k.owner === email),
    ).length;
  };
  await expect(board.locator(".ticket")).toHaveCount(count("", false));
  await expect(board.locator(".firm-dot")).toHaveCount(0);
  for (const company of workspace.companies) {
    await expect(board.locator(`.firm-logo[title="${company}"]`)).toHaveCount(
      count(company, false),
    );
  }
  await expect(
    board.locator('.ticket-owner[title="Radosław Adamczyk"]').first(),
  ).toHaveText("R. Adamczyk");
  await selectCompany(page, "3mindset");
  await expect(page).toHaveURL(/#board$/);
  await expect(board.locator(".ticket")).toHaveCount(count("3mindset", false));
  await mine.click();
  await expect(board.locator(".ticket")).toHaveCount(count("3mindset", true));
  await tab.getByText("Baltic Digital").click();
  await expect(firm).toHaveAccessibleName("Firma · Baltic Digital");
  await expect(board.locator(".ticket")).toHaveCount(
    count("Baltic Digital", true),
  );
  await page.reload();
  await expect(mine).toHaveAttribute("aria-pressed", "true");
  await expect(firm).toHaveAccessibleName("Firma · Baltic Digital");
  await expect(board.locator(".ticket")).toHaveCount(
    count("Baltic Digital", true),
  );
  await expect(board.locator('.ticket-owner[title="Anna Nowak"]')).toHaveCount(
    0,
  );
  await page.locator(".filters select").selectOption({ index: 2 });
  const selected = await page.locator(".filters select").inputValue();
  await page.locator(".actions .primary").click();
  await expect(page.locator("dialog select[name=client]")).toHaveValue(
    selected,
  );
  await page.keyboard.press("Escape");
  await selectCompany(page, "Wszystkie firmy");
  await expect(page.locator(".filters select")).toHaveValue("0");
  await expect(board.locator(".ticket")).toHaveCount(count("", true));
  await mine.click();
  await expect(board.locator(".ticket")).toHaveCount(count("", false));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 920 });
    await page.waitForTimeout(550);
    await expect(board).not.toContainText("Czas pracy");
    const inline = await board.locator(".ticket-meta").evaluateAll((rows) =>
      rows.every((row) => {
        const centers = Array.from(row.children, (child) => {
          const box = child.getBoundingClientRect();
          return box.top + box.height / 2;
        });
        return Math.max(...centers) - Math.min(...centers) < 1;
      }),
    );
    expect(inline).toBe(true);
    await page.screenshot({ path: "test-results/crmboard" + width + ".png" });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
  }
});

test("admin can select several companies for staff", async ({ page }) => {
  await page.goto("/#access");
  await page.getByRole("button", { name: "Nadaj dostęp" }).click();
  await expect(page.locator("dialog .primary")).toBeDisabled();
  await page.getByLabel("3mindset").check();
  await page.getByLabel("Baltic Digital").check();
  await expect(page.locator("dialog .primary")).toBeEnabled();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Edytuj rolę i firmy · Anna Nowak" })
    .click();
  await expect(page.locator("dialog input:checked")).toHaveCount(3);
});
