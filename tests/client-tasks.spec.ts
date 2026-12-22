import { expect, test } from "@playwright/test";
import { iso } from "../src/model";

test("client task progress by category and due month, including the read-only portal", async ({
  page,
}) => {
  const headers = { "X-CRM": "1" };
  const post = (path: string, data: unknown) =>
    page.request.post("/api/" + path, { headers, data });
  const owner = "radek@example.com";
  const login = async (credential: string) =>
    expect((await post("login", { credential })).ok()).toBe(true);
  expect((await (await page.request.get("/api/session")).json()).demo).toBe(
    true,
  );
  await login(owner);
  const month = iso().slice(0, 7);
  const lastYear = String(Number(month.slice(0, 4)) - 1) + month.slice(4);
  const ids: number[] = [];
  // Keep the totals independent of tasks already present in the demo.
  await page.route("**/api/workspace", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.tasks = data.tasks.filter((k: { id: number }) => ids.includes(k.id));
    await route.fulfill({ response, json: data });
  });
  try {
    for (const [title, category, status, due, client] of [
      ["Dostępy", "start", 6, lastYear, 1],
      ["Audyt", "start", 2, month, 1],
      ["Optymalizacja", "cycle", 3, month, 1],
      ["Raport", "cycle", 0, month, 1],
      ["Archiwum", "cycle", 1, lastYear, 1],
      ["Inna firma", "cycle", 3, month, 2],
      ["Konsultacja", "extra", 3, month, 1],
    ]) {
      const result = await post("tasks", {
        title,
        client,
        status,
        owner,
        due: due + "-01",
        plan: { category },
      });
      expect(result.ok()).toBe(true);
      ids.push(await result.json());
    }
    await page.goto("/#client/1");
    const card = page.locator(".client-tasks");
    const start = card.getByRole("button", { name: /^Startowe/ });
    const cycle = card.getByRole("button", { name: /^Pakiet miesięczny/ });
    const period = card.getByLabel("Miesiąc pakietu");
    const rows = card.locator(".taskRow");
    await expect(start).toContainText("1/2");
    await expect(cycle).toContainText("50%");
    await expect(period).toHaveValue(month);
    await expect(rows).toHaveCount(6);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 980 });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      await card.screenshot({
        path: "test-results/tasks-" + width + ".png",
        animations: "disabled",
      });
    }
    await period.selectOption(lastYear);
    await expect(start).toContainText("1/2");
    await expect(cycle).toContainText("0/1");
    await expect(rows).toHaveCount(1);
    await rows.filter({ hasText: "Archiwum" }).click();
    await page.locator("dialog select[name=category]").selectOption("start");
    await page.locator("dialog select[name=status]").selectOption("3");
    await page.locator("dialog .submit .primary").click();
    await expect(start).toContainText("2/3");
    await expect(start).toContainText("67%");
    await expect(period).toHaveValue(month);
    await login("julia@example.com");
    await page.reload();
    await expect(start).toContainText("2/3");
    await start.click();
    await expect(rows).toHaveCount(3);
    await rows.filter({ hasText: "Audyt" }).click();
    await expect(page.locator("dialog h2")).toHaveText("Audyt");
    await expect(page.locator("dialog select")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await card.getByText("Pokaż wszystkie").click();
    await expect(rows).toHaveCount(6);
  } finally {
    await login(owner);
    for (const id of ids)
      await page.request.delete("/api/tasks/" + id, { headers });
  }
});
