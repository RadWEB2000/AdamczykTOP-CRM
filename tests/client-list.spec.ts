import { test, expect } from "@playwright/test";

test("client list shows the team, payment colour and task progress", async ({
  page,
}) => {
  await page.goto("/#clients");
  await expect(page.locator("[data-client]").first()).toBeVisible();
  const workspace = await (await page.request.get("/api/workspace")).json();
  const client = workspace.clients[0];
  const name = (email: string | null) =>
    workspace.users.find((u: { email: string }) => u.email === email)?.name ??
    "—";
  const row = page.locator(`[data-client="${client.id}"]`);
  await expect(row).toContainText(client.name);
  await expect(row).toContainText(client.company);
  await expect(row.locator(".client-person")).toHaveText([
    name(client.specialist),
    name(client.manager),
  ]);
  await expect(
    page.locator(".client-list select, .client-rows input"),
  ).toHaveCount(0);
  await expect(row.locator(".client-work")).toHaveText("");
  try {
    const seen = new Set<string>();
    for (const billing of ["ok", "late", "paused", "collection"]) {
      await page.request.post("/api/clients", {
        headers: { "X-CRM": "1" },
        data: { ...client, billing },
      });
      await page.reload();
      const dot = row.locator(".billing");
      await expect(dot).toHaveAttribute("data-billing", billing);
      seen.add(
        await dot.evaluate((el) => getComputedStyle(el).backgroundColor),
      );
    }
    expect(seen.size).toBe(4);
  } finally {
    await page.request.post("/api/clients", {
      headers: { "X-CRM": "1" },
      data: client,
    });
  }
  for (const width of [1440, 1100, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: "test-results/client-list" + width + ".png",
      animations: "disabled",
    });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
  }
  // Clicking a cell, not just the name, opens the client.
  await row.locator(".client-person").first().click({ force: true, delay: 60 });
  await expect(page.locator("h1")).toHaveText(client.name);
});

test("column headers sort the client list both ways", async ({ page }) => {
  await page.goto("/#clients");
  const names = page.locator(".client-open strong");
  await expect(names.first()).toBeVisible();
  const compare = new Intl.Collator("pl", { numeric: true }).compare;
  const sorted = (await names.allTextContents()).sort(compare);
  const header = (key: string) => page.locator(`[data-sort="${key}"]`);
  await header("client").click();
  await expect(names).toHaveText(sorted);
  await header("client").click();
  await expect(names).toHaveText([...sorted].reverse());

  for (const [key, column] of [
    ["specialist", 0],
    ["manager", 1],
  ] as const)
    for (const direction of [1, -1]) {
      await header(key).click();
      const people = await page
        .locator("[data-client]")
        .evaluateAll(
          (rows, i) =>
            rows.map(
              (r) => r.querySelectorAll(".client-person")[i].textContent!,
            ),
          column,
        );
      const filled = people.filter((p) => p !== "—");
      expect(filled).toEqual(
        [...filled].sort((a, b) => direction * compare(a, b)),
      );
      // Clients without a person stay at the bottom.
      expect(people.slice(0, filled.length)).toEqual(filled);
    }

  const statuses = async () =>
    (
      await page
        .locator(".billing")
        .evaluateAll((dots) =>
          dots.map((d) => d.getAttribute("data-billing") || ""),
        )
    ).map((s) => ["ok", "late", "paused", "collection", ""].indexOf(s));
  await header("billing").click();
  const order = await statuses();
  expect(order).toEqual([...order].sort());

  const ratios = () =>
    page.locator(".client-work").evaluateAll((bars) =>
      bars
        .map((b) => (b.getAttribute("title") || "").split("/").map(Number))
        .filter((p) => p.length === 2)
        .map(([done, all]) => done / all),
    );
  await header("tasks").click();
  const up = await ratios();
  expect(up).toEqual([...up].sort((a, b) => a - b));
  await header("tasks").click();
  const down = await ratios();
  expect(down).toEqual([...down].sort((a, b) => b - a));
  await page.screenshot({ path: "test-results/client-sort.png" });
  await page.setViewportSize({ width: 390, height: 900 });
  await header("client").click();
  await expect(names).toHaveText(sorted);
  await page.screenshot({ path: "test-results/client-sort390.png" });
});
