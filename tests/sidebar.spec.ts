import { test, expect } from "@playwright/test";

test("sidebar groups, footer and keyboard shortcuts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/");
  await expect(page.locator(".nav-group h4")).toHaveText([
    "Menu główne",
    "Narzędzia SEO",
    "Narzędzia firmowe",
    "Zespół",
  ]);
  await expect(page.locator(".nav-group button > span")).toHaveText([
    "Przegląd",
    "Klienci",
    "Zadania",
    "Kalendarz",
    "Content",
    "Linki zewnętrzne",
    "SERP i frazy",
    "Generator ofert",
    "Szablony zadań",
    "Baza wiedzy",
    "Pracownicy",
  ]);
  const footer = page.locator(".side-foot button");
  await expect(footer).toHaveCount(4);
  for (const [i, name] of ["Ustawienia", "Dostępy", "Pomoc"].entries())
    await expect(footer.nth(i)).toHaveAttribute(
      "title",
      new RegExp("^" + name),
    );
  await expect(footer.nth(3)).toHaveAttribute("title", /^Wersja \d/);
  const pages = Object.entries({
    2: "clients",
    3: "board",
    4: "calendar",
    5: "content",
    6: "backlinks",
    7: "tools",
    8: "offers",
    9: "template",
    0: "doc",
    p: "employees",
    a: "access",
    1: "home",
  });
  for (const [key, hash] of pages) {
    await page.keyboard.press(
      "Alt+" + (/\d/.test(key) ? "Digit" + key : "Key" + key.toUpperCase()),
    );
    await expect(page).toHaveURL(new RegExp("#" + hash + "$"));
    await expect(page.locator("aside .active")).toHaveCount(1);
  }
  await page.locator(".nav-group button").nth(1).hover();
  await expect(page.locator("aside kbd")).toHaveCount(0);
  await expect(page.locator("aside [title*='Alt']")).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/sidebar.png" });

  // Shortcuts stay out of the way while typing.
  await page.keyboard.press("Alt+Digit2");
  await page.locator(".lookup").fill("");
  await page.locator(".lookup").press("Alt+Digit3");
  await page.locator(".lookup").press("?");
  await expect(page).toHaveURL(/#clients$/);
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.locator(".lookup").blur();

  await page.keyboard.press("?");
  await expect(page.locator("dialog h2")).toHaveText("Pomoc");
  await expect(page.locator(".help tbody tr")).toHaveCount(18);
  await page.keyboard.press("Alt+Digit3");
  await expect(page).toHaveURL(/#clients$/);
  await page.screenshot({ path: "test-results/help.png" });
  await page.keyboard.press("Escape");
  for (const [key, title] of [
    ["S", "Nowe spotkanie"],
    ["W", "Nowe wydarzenie"],
  ]) {
    await page.keyboard.press("Alt+Key" + key);
    await expect(page.locator("dialog h2")).toHaveText(title);
    await expect(page.getByLabel("Tytuł")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog")).toHaveCount(0);
  }
  // A shortcut also closes the open Create menu.
  await page.locator(".quick-hub > .btn").click();
  await expect(page.locator(".hub-menu kbd")).toHaveCount(3);
  await page.screenshot({ path: "test-results/create-keys.png" });
  await page.keyboard.press("Alt+KeyN");
  await expect(page.locator("dialog .task-sheet")).toBeVisible();
  await expect(page.locator(".hub-menu")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+KeyK");
  await expect(page.locator("dialog input")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.locator(".navbar .search").click();
  await expect(page.locator("dialog input")).toBeFocused();
  await page.keyboard.type("kalendarz");
  await expect(page.locator("dialog input")).toHaveValue("kalendarz");
  await page.locator("dialog input").press("Enter");
  await expect(page).toHaveURL(/#calendar$/);
  await page.locator(".side-foot button").first().click();
  await expect(page.locator("dialog h2")).toHaveText("Ustawienia");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+KeyB");
  await expect(page.locator(".app")).toHaveClass(/compact/);
  await page.mouse.move(700, 500);
  await page.screenshot({ path: "test-results/sidebar-compact.png" });
  await page.keyboard.press("Alt+KeyB");
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/sidebar-short.png" });
});

test("sidebar groups fold, except the main menu", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/");
  const groups = page.locator(".nav-group");
  await expect(groups).toHaveCount(4);
  await expect(groups.first().locator("h4 button")).toHaveCount(0);
  const seo = groups.nth(1);
  const items = seo.locator("> button:visible");
  await expect(items).toHaveCount(3);
  await seo.locator("h4 button").click();
  await groups.nth(3).locator("h4 button").click();
  await expect(items).toHaveCount(0);
  await page.reload();
  await expect(seo.locator("h4 button")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(items).toHaveCount(0);
  await expect(groups.nth(2).locator("> button:visible")).toHaveCount(2);
  // A shortcut still opens a page from a folded group and shows only that page.
  await page.keyboard.press("Alt+Digit6");
  await expect(items).toHaveText([/Linki zewnętrzne/]);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/sidebar-folded.png" });
  await page.keyboard.press("Alt+KeyB");
  await expect(items).toHaveCount(3);
  await page.keyboard.press("Alt+KeyB");
  await seo.locator("h4 button").click();
  await expect(items).toHaveCount(3);
});
