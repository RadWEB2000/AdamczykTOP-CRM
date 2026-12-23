import { test, expect } from "@playwright/test";

test("admin creates employees, edits team roles, filters and assigns contacts", async ({
  page,
}) => {
  const request = page.request;
  const headers = { "X-CRM": "1" };
  expect((await (await request.get("/api/session")).json()).demo).toBe(true);
  await request.post("/api/login", {
    headers,
    data: { credential: "radek@example.com" },
  });
  const email = "roles-" + Date.now() + "@example.com";
  const second = "content-" + Date.now() + "@example.com";
  const created: string[] = [];
  const dialog = page.locator("dialog");
  const save = async () => {
    await dialog.locator(".submit .primary").click();
    await expect(dialog).toHaveCount(0);
  };
  const employee = page.locator(".access-person").filter({ hasText: email });
  try {
    await page.goto("/#access");
    await page.getByRole("button", { name: "Nadaj dostęp" }).click();
    const role = dialog.locator("[name=position]");
    await expect(role.locator("option")).toHaveText([
      "Nie przypisano",
      "CEO",
      "Specjalista SEO",
      "Opiekun klienta",
      "Copywriter",
    ]);
    await dialog.locator("[name=role]").selectOption("client");
    await expect(role).toHaveCount(0);
    await dialog.locator("[name=role]").selectOption("staff");
    await dialog.locator("[name=name]").fill("Klara Zielińska");
    await dialog.locator("[name=email]").fill(email);
    await role.selectOption("copywriter");
    await expect(dialog.locator(".submit .primary")).toBeDisabled();
    await dialog.getByLabel("Adamczyk.TOP").check();
    await save();
    created.push(email);
    await expect(employee.locator(".position")).toHaveText("Copywriter");
    await employee.locator("button:not(.danger)").click();
    await expect(role).toHaveValue("copywriter");
    await role.selectOption("account_manager");
    await dialog.getByLabel("3mindset").check();
    await save();
    await expect(employee).toContainText("Opiekun klienta");
    await expect(employee).toContainText("3mindset");
    const result = await request.post("/api/users", {
      headers,
      data: {
        email: second,
        name: "Michał Kowal",
        role: "staff",
        position: "copywriter",
        companies: ["Baltic Digital"],
      },
    });
    expect(result.ok()).toBe(true);
    created.push(second);
    await page.reload();
    await expect(employee.locator(".position")).toHaveText("Opiekun klienta");
    const filter = page.locator(".access-tools select");
    await filter.selectOption("copywriter");
    await expect(employee).toHaveCount(0);
    await expect(page.locator(".access-list")).toContainText(second);
    await filter.selectOption("");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      await page.screenshot({
        path: "test-results/roles-" + width + ".png",
        fullPage: true,
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#client/1");
    await page
      .getByRole("button", { name: "Edytuj", exact: true })
      .first()
      .click();
    await expect(dialog.locator("[name=manager] option").nth(1)).toHaveText(
      "Klara Zielińska · Opiekun klienta",
    );
    await expect(
      dialog.locator("[name=specialist] option").nth(1),
    ).toContainText("Specjalista SEO");
    await expect(dialog.locator("[name=manager]")).not.toContainText(
      "Michał Kowal",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Nowe zadanie" }).click();
    await expect(dialog.locator("[name=owner]")).toContainText(
      "Klara Zielińska · Opiekun klienta",
    );
  } finally {
    for (const address of created)
      await request.delete("/api/users?email=" + encodeURIComponent(address), {
        headers,
      });
  }
});
