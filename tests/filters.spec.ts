import { test, expect } from "@playwright/test";

test("company and Me Mode work together across navigation and reloads", async ({
  page,
}) => {
  await page.goto("/#board");
  const board = page.locator(".board");
  const firm = page.locator(".company-switch select");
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
  await firm.selectOption("3mindset");
  await expect(page).toHaveURL(/#board$/);
  await expect(board.locator(".ticket")).toHaveCount(count("3mindset", false));
  await mine.click();
  await expect(board.locator(".ticket")).toHaveCount(count("3mindset", true));
  await tab.getByText("Baltic Digital").click();
  await expect(firm).toHaveValue("Baltic Digital");
  await expect(board.locator(".ticket")).toHaveCount(
    count("Baltic Digital", true),
  );
  await page.reload();
  await expect(mine).toHaveAttribute("aria-pressed", "true");
  await expect(firm).toHaveValue("Baltic Digital");
  await expect(board.locator(".ticket")).toHaveCount(
    count("Baltic Digital", true),
  );
  await expect(
    board.locator(".ticket").filter({ hasText: "Anna Nowak" }),
  ).toHaveCount(0);
  await page.locator(".filters select").selectOption({ index: 2 });
  const selected = await page.locator(".filters select").inputValue();
  await page.locator(".actions .primary").click();
  await expect(page.locator("dialog select[name=client]")).toHaveValue(
    selected,
  );
  await page.keyboard.press("Escape");
  await firm.selectOption("");
  await expect(page.locator(".filters select")).toHaveValue("0");
  await expect(board.locator(".ticket")).toHaveCount(count("", true));
  await mine.click();
  await expect(board.locator(".ticket")).toHaveCount(count("", false));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 920 });
    await page.waitForTimeout(550);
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
  await page.getByRole("button", { name: "Firmy · Anna Nowak" }).click();
  await expect(page.locator("dialog input:checked")).toHaveCount(3);
});
