import { test, expect } from "@playwright/test";

test("team publishes per-domain guides and the client can only read them", async ({
  page,
}) => {
  const headers = { "X-CRM": "1" };
  const login = async (credential: string) => {
    const response = await page.request.post("/api/login", {
      headers,
      data: { credential },
    });
    expect(response.ok()).toBe(true);
  };
  expect((await (await page.request.get("/api/session")).json()).demo).toBe(
    true,
  );
  await login("radek@example.com");
  const title = "Jak interpretować raport? " + Date.now();
  const api = "/api/portal/1/knowledge";
  const openLibrary = () =>
    page.locator(".portal-tabs").getByText("Baza wiedzy").click();
  const library = page.locator(".client-knowledge");
  const article = library.locator(".article");
  try {
    await page.goto("/#client/1/portal");
    await openLibrary();
    await library.getByText("Nowa strona").click();
    await expect(page.locator("dialog")).toContainText("nordichome.pl");
    await page.locator("dialog [name=title]").fill(title);
    await page.locator("dialog [name=folder]").fill("Raporty");
    await page.locator("dialog #editor").fill("## Wyświetlenia");
    await page.getByText("Podgląd", { exact: true }).click();
    await expect(page.locator("dialog .prose h2")).toHaveText("Wyświetlenia");
    await page.getByRole("button", { name: "Opublikuj", exact: true }).click();
    await expect(article.locator(".split h2")).toHaveText(title);
    await article.getByRole("button", { name: "Edytuj" }).click();
    await page.locator("dialog #editor").fill("## Kliknięcia");
    await page.getByRole("button", { name: "Zapisz", exact: true }).click();
    await expect(article.locator(".prose h2")).toHaveText("Kliknięcia");

    await login("julia@example.com");
    await page.reload();
    await page.locator("aside .portal-nav").getByText("Baza wiedzy").click();
    await library.getByRole("button", { name: title }).click();
    await expect(article.locator(".prose h2")).toHaveText("Kliknięcia");
    await expect(library.locator("input, .primary, .circle")).toHaveCount(0);
    await expect(library).not.toContainText("Audyt techniczny");
    await login("radek@example.com");
    await page.reload();
    await page
      .locator(".client-tabs")
      .getByText("Panel klienta", { exact: true })
      .click();
    await openLibrary();
    await library.getByRole("button", { name: title }).click();
    await expect(article.locator(".split h2")).toHaveText(title);
    await article.getByRole("button", { name: "Edytuj" }).click();
    page.once("dialog", (d) => d.accept());
    await page.locator("dialog .danger").click();
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(library).toBeVisible();
    await expect(library).not.toContainText(title);
    await login("julia@example.com");
    await page.goto("/#client/1/knowledge");
    await page.reload();
    await expect(library).toBeVisible();
    await expect(library).not.toContainText(title);
    if (process.env.CRM_DISPOSABLE_DEMO === "1") {
      await expect(article.locator(".split h2")).toHaveText(
        "Jak czytać wyniki SEO?",
      );
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
          width,
        );
        await page.screenshot({
          path: "test-results/knowledge-" + width + ".png",
          fullPage: true,
          animations: "disabled",
        });
      }
    }
  } finally {
    await login("radek@example.com");
    for (const row of await (await page.request.get(api)).json()) {
      if (row.title !== title) continue;
      const path = api + "/" + row.id;
      const { revision } = await (await page.request.get(path)).json();
      await page.request.delete(path + "?revision=" + revision, { headers });
    }
  }
});
