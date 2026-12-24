import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

test("employee profile, scoped work, clients and assignment", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("nav").getByRole("button", { name: "Pracownicy" }).click();
  const directory = page.locator(".employee-directory");
  const profile = page.locator(".employee-profile");
  const list = profile.locator(".employee-row");
  await expect(profile.locator("h2")).toHaveText("Radosław Adamczyk");
  await expect(directory).not.toContainText("Julia Mazur");
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(410);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: "test-results/employees-" + width + ".png",
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const search = directory.getByRole("searchbox");
  await search.fill("unknown@example.invalid");
  await expect(profile).toHaveCount(0);
  await page.getByText("Wyczyść filtry").click();
  await search.fill("ANNA@");
  await expect(profile.locator("h2")).toHaveText("Anna Nowak");
  await search.clear();
  await directory.getByLabel("Rola w zespole").selectOption("seo");
  await directory.getByText("Anna Nowak").click();
  await expect(profile).toContainText("anna@example.com");
  await selectCompany(page, "3mindset");
  const data = await (await page.request.get("/api/workspace")).json();
  const clients = data.clients.filter(
    (c: { company: string }) => c.company === "3mindset",
  );
  const assigned = data.tasks.filter(
    (k: { client: number; owner: string }) =>
      clients.some((c: { id: number }) => c.id === k.client) &&
      k.owner === "anna@example.com",
  );
  for (const [key, done] of [
    ["open", false],
    ["done", true],
  ] as const) {
    await profile.locator('[data-view="' + key + '"]').click();
    const rows = assigned.filter(
      (k: { status: number }) => [3, 6].includes(k.status) === done,
    );
    await expect(list).toHaveCount(Math.min(10, rows.length));
    if (rows.length) {
      await list.first().click();
      await expect(page.locator("dialog [name=owner]")).toHaveValue(
        "anna@example.com",
      );
      await page.keyboard.press("Escape");
    }
  }
  await profile.getByRole("button", { name: "Nowe zadanie" }).click();
  const dialog = page.locator("dialog");
  await expect(dialog.locator("[name=owner]")).toHaveValue("anna@example.com");
  await dialog.locator("[name=client]").selectOption({ index: 1 });
  await expect(dialog.locator("[name=owner]")).toHaveValue("anna@example.com");
  await page.keyboard.press("Escape");
  await profile.getByRole("button", { name: "Edytuj · Anna Nowak" }).click();
  await expect(dialog.locator("[name=position]")).toHaveValue("seo");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Dodaj pracownika" }).click();
  await expect(dialog.locator("[name=role]")).toHaveValue("staff");
  await expect(dialog.getByLabel("3mindset")).toBeChecked();
  await expect(dialog.locator("input:checked")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await profile.locator('[data-view="clients"]').click();
  const sites = clients.filter(
    (c: { specialist: string; manager: string }) =>
      c.specialist === "anna@example.com" || c.manager === "anna@example.com",
  );
  await expect(list).toHaveCount(sites.length);
  if (!sites.length) {
    await expect(
      profile.getByText("Brak przypisanych klientów."),
    ).toBeVisible();
    await directory.getByLabel("Rola w zespole").selectOption("");
    await directory.getByText("Radosław Adamczyk").click();
    await profile.locator('[data-view="clients"]').click();
  }
  await list.first().click();
  await expect(page).toHaveURL(/#client\/\d+/);
});

test("staff can view colleagues, clients have no employee directory", async ({
  page,
}) => {
  const login = async (name: string) => {
    const res = await page.request.post("/api/login", {
      headers: { "X-CRM": "1" },
      data: { credential: name + "@example.com" },
    });
    expect(res.ok()).toBe(true);
    await page.goto("/#employees");
    await page.reload();
  };
  await login("anna");
  await expect(page.locator(".employee-profile h2")).toHaveText("Anna Nowak");
  await expect(page.getByText("Dodaj pracownika")).toHaveCount(0);
  await expect(page.locator(".employee-info button")).toHaveCount(0);
  await login("julia");
  await expect(page.locator("h1")).toHaveText("Nordic Home");
  await expect(page.locator(".employees")).toHaveCount(0);
  await expect(page.getByText("Pracownicy")).toHaveCount(0);
});
