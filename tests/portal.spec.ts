import { test, expect } from "@playwright/test";

test("client domains, branding, shared content and private navigation", async ({
  page,
}) => {
  const headers = { "X-CRM": "1" };
  const post = (path: string, data: unknown) =>
    page.request.post("/api/" + path, { data, headers });
  const login = async (credential: string) =>
    expect((await post("login", { credential })).ok()).toBe(true);
  expect((await (await page.request.get("/api/session")).json()).demo).toBe(
    true,
  );
  await login("radek@example.com");
  const email = "portal-" + Date.now() + "@example.com";
  const title = "Poradnik " + Date.now();
  const name = "Julia Nowak";
  const path = "projects/2/content";
  const created = await post("users", {
    email,
    name,
    role: "client",
    domains: [1],
  });
  expect(created.ok()).toBe(true);
  const content = await post(path, {
    title,
    body: "Treść do weryfikacji",
    status: 3,
    brief: { comment: "Prywatny brief" },
  });
  const id = await content.json();
  try {
    await page.goto("/#access");
    await page.getByRole("button", { name: "Domeny · " + name }).click();
    await page.getByLabel(/fitzone.com/).check();
    await page.locator("dialog .primary").click();
    await expect(page.locator("dialog")).toHaveCount(0);
    await login(email);
    await page.goto("/#client/1/urls");
    await page.reload();
    const menu = page.locator("aside .portal-nav");
    await expect(menu.locator("button span")).toHaveText([
      "Wyniki",
      "Działania",
      "Treści",
      "Zgody",
      "Baza wiedzy",
      "Czat",
    ]);
    await expect(page.locator("main .client-tabs")).toHaveCount(0);
    await expect(menu.getByTitle("Wyniki")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.locator(".domain-nav")).toHaveCount(2);
    await expect(page.locator(".contacts a")).toHaveCount(2);
    await menu.getByTitle("Czat").click();
    await expect(page.locator(".portal-chat")).toBeVisible();
    await page.getByTitle("fitzone.com", { exact: true }).click();
    await expect(page).toHaveURL(/#client\/2\/chat$/);
    await expect(menu.getByTitle("Czat")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await menu.getByTitle("Działania").click();
    await expect(page.locator(".portal-activity")).toBeVisible();
    await menu.getByTitle("Wyniki").click();
    await expect(page.locator("aside img")).toHaveAttribute("alt", "3mindset");
    await expect(
      page.locator(
        "aside .brand,.search,.bell,.version-button,.client-tasks,.donut,.shortcuts,.records",
      ),
    ).toHaveCount(0);
    await page.keyboard.press("Control+k");
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator(".source-chart")).toHaveCount(2);
    await expect(page.locator(".contacts")).toContainText("Specjalista SEO");
    if (await page.locator(".sample-nav").count())
      await expect(page.locator(".sample-nav b")).toHaveText("3mindset");
    await expect(page.locator(".chat-switch")).toHaveCount(0);
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 930 });
      await page.waitForTimeout(500);
      expect
        .soft(await page.evaluate(() => document.body.scrollWidth))
        .toBe(width);
      await page.screenshot({
        path: "test-results/portal-" + width + ".png",
        fullPage: true,
        animations: "disabled",
      });
    }
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const contentButton = menu.getByTitle("Treści");
    await expect(contentButton).toBeInViewport();
    await expect(contentButton.locator("em")).toHaveText("1");
    await contentButton.click();
    await expect(page.locator(".app")).not.toHaveClass(/mobile/);
    await expect(contentButton).toHaveAttribute("aria-current", "page");
    await page.getByText(title, { exact: true }).click();
    await expect(page.locator("dialog")).toContainText("Treść do weryfikacji");
    await expect(page.locator("dialog")).not.toContainText("Prywatny brief");
    page.once("dialog", (d) => d.accept());
    await page.getByText("Akceptuję treść").click();
    await expect(
      page.locator(".review-row").filter({ hasText: title }),
    ).toContainText("Zaakceptowano");
    await expect(contentButton.locator("em")).toHaveCount(0);
  } finally {
    await login("radek@example.com");
    const row = await (
      await page.request.get("/api/" + path + "/" + id)
    ).json();
    await page.request.delete(
      "/api/" + path + "/" + id + "?revision=" + row.revision,
      { headers },
    );
    await page.request.delete("/api/users?email=" + encodeURIComponent(email), {
      headers,
    });
  }
});

test("publish monthly work, separate chats and request navigation consent", async ({
  page,
}) => {
  test.skip(
    process.env.CRM_DISPOSABLE_DEMO !== "1",
    "Saves messages and a decision. Requires a disposable demo database.",
  );
  const headers = { "X-CRM": "1" };
  const name = "Nawigacja " + Date.now();
  await page.goto("/#client/1");
  await page.getByText("Wewnętrzny", { exact: true }).click();
  await page.locator(".chat input").fill("Tylko dla pracowników");
  await page.locator(".chat .primary").click();
  await expect(page.locator(".messages")).toContainText(
    "Tylko dla pracowników",
  );
  await page.getByText("Z klientem", { exact: true }).click();
  await page.locator(".chat input").fill("Prosimy o sprawdzenie propozycji.");
  await page.locator(".chat .primary").click();
  await expect(page.locator(".messages")).toContainText("Prosimy");
  await page.getByText("Panel klienta", { exact: true }).click();
  await page.getByText("Dodaj opis").click();
  await page.locator("dialog textarea").fill("Poprawiliśmy linkowanie.");
  await page.getByText("Opublikuj opis").click();
  await expect(page.locator(".activity")).toContainText("Poprawiliśmy");
  await page.locator(".portal-tabs").getByText("Zgody").click();
  await page.getByText("Zaproponuj zmianę").click();
  await page.locator("dialog input").fill(name);
  await page.locator("dialog textarea").fill("Nowe menu");
  await page.getByText("Wyślij do akceptacji").click();
  await expect(page.getByText(name)).toBeVisible();
  await page.request.post("/api/login", {
    headers,
    data: { credential: "julia@example.com" },
  });
  await page.reload();
  await expect(page.locator(".activity")).toContainText("Poprawiliśmy");
  await expect(page.locator(".messages")).toContainText("Prosimy");
  await expect(page.locator(".messages")).not.toContainText(
    "Tylko dla pracowników",
  );
  await page.locator("aside .portal-nav").getByTitle("Zgody").click();
  await page.getByText(name).click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Wyrażam zgodę", { exact: true }).click();
  await expect(
    page.locator(".review-row").filter({ hasText: name }),
  ).toContainText("Zaakceptowano");
});
