import { test, expect } from "@playwright/test";

test("task time persists, can be stopped from the navbar and corrected in history", async ({
  page,
}) => {
  const req = page.request;
  const headers = { "X-CRM": "1" };
  const post = (path: string, data: unknown) =>
    req.post("/api/" + path, { data, headers });
  const session = await (await req.get("/api/session")).json();
  expect(session.demo).toBe(true);
  const email = "clock" + Date.now() + "@example.com";
  const title = "Timer " + Date.now();
  const login = async (credential: string) =>
    expect((await post("login", { credential })).ok()).toBe(true);
  await login("radek@example.com");
  expect(
    (
      await post("users", {
        email,
        name: "Test czasu",
        role: "staff",
        companies: ["Adamczyk.TOP"],
      })
    ).ok(),
  ).toBe(true);
  let id: number | undefined;
  try {
    await login(email);
    const created = await post("tasks", {
      client: 1,
      title,
      owner: email,
      due: "2026-12-01",
      status: 1,
    });
    expect(created.ok()).toBe(true);
    id = await created.json();
    await page.goto("/#board");
    const card = page.locator(".ticket").filter({ hasText: title });
    const timer = page.locator(".active-timer");
    const panel = page.locator("dialog .tracking");
    const duration = card.locator(".ticket-time .duration");
    await expect(duration).toHaveText("00:00:00");
    await expect(card.locator("button")).toHaveCount(1);
    await duration.click();
    await expect(timer).toHaveCount(0);
    await card.locator(".ticket-open").click();
    await panel.getByLabel("Uruchom licznik").click();
    await expect(panel.getByLabel("Zatrzymaj licznik")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(timer.locator(".active-title")).toHaveText(title);
    await expect(duration).not.toHaveText("00:00:00");
    await expect(card.locator(".timer-button")).toHaveCount(0);
    await page.reload();
    await expect(timer.locator(".active-title")).toHaveText(title);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 930 });
      await page.waitForTimeout(500);
      expect
        .soft(await page.evaluate(() => document.body.scrollWidth))
        .toBe(width);
      await page.screenshot({ path: "test-results/crmtimer" + width + ".png" });
    }
    await page.setViewportSize({ width: 1280, height: 940 });
    await page.locator('nav button[title^="Przegląd"]').click();
    await timer.locator(".stop-session").click();
    await expect(timer).toHaveCount(0);
    await page.locator('nav button[title^="Zadania"]').click();
    await expect(card.locator(".duration")).not.toHaveText("00:00:00");
    await card.locator(".ticket-open").click();
    await panel.getByText("Historia").click();
    await panel.getByLabel("Popraw czas").click();
    await panel.locator("input").fill("00:05:30");
    await panel.getByLabel("Zapisz czas").click();
    await expect(panel.locator(".time-entry .duration")).toHaveText("00:05:30");
    await panel.getByText("Dodaj czas").click();
    await panel.locator("input").fill("15");
    await panel.getByLabel("Zapisz czas").click();
    await expect(panel.locator(".time-person .duration")).toHaveText(
      "00:20:30",
    );
    await page.screenshot({ path: "test-results/crmtimepanel.png" });
    await expect(duration).toHaveText("00:20:30");
    await panel.getByLabel("Uruchom licznik").click();
    await expect(panel.getByLabel("Zatrzymaj licznik")).toBeVisible();
    await page.locator("dialog select[name=status]").selectOption("6");
    await page.locator("dialog .submit .primary").click();
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(timer).toHaveCount(0);
    expect((await (await req.get("/api/time/" + id)).json()).length).toBe(3);
  } finally {
    await login("radek@example.com");
    if (id) await req.delete("/api/tasks/" + id, { headers });
    await req.delete("/api/users?email=" + encodeURIComponent(email), {
      headers,
    });
  }
});
