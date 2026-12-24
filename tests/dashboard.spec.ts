import { test, expect } from "@playwright/test";
test("dashboard", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".personal-time")).toBeVisible();
  await expect(page.locator(".personal-feed")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1280, 1024, 390]) {
    await page.setViewportSize({ width, height: 960 });
    await page.waitForTimeout(700);
    await page.screenshot({
      path: "test-results/crm" + width + ".png",
      fullPage: true,
    });
    expect
      .soft(await page.evaluate(() => document.body.scrollWidth))
      .toBe(width);
  }
  const preview = page.locator(".client-preview button");
  await expect(preview).toHaveCount(3);
  await page.getByRole("button", { name: "Pokaż wszystkich" }).click();
  expect(await preview.count()).toBeGreaterThan(3);
  await page.getByRole("button", { name: "Zwiń", exact: true }).click();
  await expect(preview).toHaveCount(3);
  await page.getByRole("button", { name: "Wyniki SEO" }).click();
  await expect(page.locator(".graph")).toBeVisible();
  await page.getByRole("button", { name: "Mój dzień" }).click();
  await expect(page.locator(".personal-time")).toBeVisible();
  expect(errors).toEqual([]);
});

test("personal scope, time periods, calendar, approvals, messages and goals", async ({
  page,
}) => {
  test.skip(
    process.env.CRM_DISPOSABLE_DEMO !== "1",
    "Creates messages and personal goals in a temporary database.",
  );
  const post = async (path: string, data: unknown) => {
    const res = await page.request.post("/api/" + path, {
      headers: { "X-CRM": "1" },
      data,
    });
    expect(res.ok()).toBe(true);
    return res.json();
  };
  await post("login", { credential: "julia@example.com" });
  await post("comments", { client: 1, body: "Proszę o kontakt" });
  await post("login", { credential: "radek@example.com" });
  await post("portal/1/changes", { title: "Nowe logo", body: "Opis" });
  await post("projects/1/content", {
    title: "Opis kategorii",
    body: "Treść",
    status: 3,
  });
  await post("time/1/entries", { seconds: 3600 });
  await page.goto("/#home");
  const clock = page.locator(".personal-clock");
  for (const name of ["Dzień", "Tydzień", "Miesiąc"]) {
    const button = clock.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(clock.locator(".personal-time")).toHaveText("01:00:00");
  }
  await page.getByRole("button", { name: "Plan na miesiąc" }).click();
  await page.locator("dialog [name=hours]").fill("50");
  await page.locator("dialog [name=target]").fill("25");
  await page.locator("dialog .primary").click();
  await expect(page.locator(".personal-capacity")).toContainText("2%");
  await expect(page.locator(".personal-target")).toContainText("/ 25");
  await page.locator(".personal-month [aria-current=date]").click();
  await expect(page.locator(".personal-tasks h3")).toBeVisible();
  await page.getByRole("button", { name: "Następny miesiąc" }).click();
  await expect(page.locator(".personal-month [aria-current=date]")).toHaveCount(
    0,
  );
  await page
    .locator(".personal-tasks")
    .getByRole("button", { name: /Najbliższe/ })
    .click();
  await page.locator(".personal-tasks .personal-line").first().click();
  await expect(page.locator("dialog .task-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  const incoming = page.getByText("Proszę o kontakt", { exact: true });
  await incoming.click();
  await expect(page.locator("dialog .messages")).toContainText(
    "Proszę o kontakt",
  );
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/overview")).json()).messages
          .length,
    )
    .toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".personal-thread")).toHaveCount(0);
  await page
    .locator(".activity-tabs")
    .getByRole("button", { name: /Zgody.*2/ })
    .click();
  const group = page
    .locator(".approval-entry")
    .filter({ hasText: "Nordic Home" });
  await expect(group.getByRole("link")).toHaveAttribute(
    "href",
    /^mailto:.*Nowe%20logo.*Opis%20kategorii/,
  );
  await group.getByText(/Zmiany/).click();
  await expect(page.locator(".reviews")).toContainText("Nowe logo");
  await page.goBack();
  await expect(page.locator(".personal-capacity")).toContainText("2%");
});

test("Google connections load only matching email headers and upcoming meetings", async ({
  page,
}) => {
  await page.request.post("/api/login", {
    headers: { "X-CRM": "1" },
    data: { credential: "radek@example.com" },
  });
  await page.route("**/api/session", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), demo: false, googleId: "test" },
    });
  });
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:"test",expires_in:3600})})}}}',
    }),
  );
  await page.route("https://www.googleapis.com/oauth2/v3/userinfo", (route) =>
    route.fulfill({ json: { email: "radek@example.com" } }),
  );
  await page.route("https://www.googleapis.com/calendar/**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            summary: "Przegląd SEO",
            start: { dateTime: new Date(Date.now() + 3600000).toISOString() },
            hangoutLink: "https://meet.google.com/example",
          },
        ],
      },
    }),
  );
  await page.route("https://gmail.googleapis.com/**", (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split("/").pop();
    if (id === "messages")
      return route.fulfill({ json: { messages: [{ id: "1" }, { id: "2" }] } });
    return route.fulfill({
      json: {
        internalDate: String(Date.now()),
        payload: {
          headers: [
            {
              name: "Subject",
              value: id === "1" ? "Pytanie klienta" : "Inna poczta",
            },
            {
              name: "From",
              value: id === "1" ? "kontakt0@example.com" : "other@example.com",
            },
          ],
        },
      },
    });
  });
  await page.goto("/#home");
  await page.getByRole("button", { name: "Połącz Gmail" }).click();
  await expect(page.getByText("Pytanie klienta")).toBeVisible();
  await expect(page.getByText("Inna poczta")).toHaveCount(0);
  await page.getByRole("button", { name: "Połącz Google Calendar" }).click();
  await expect(
    page.getByRole("link", { name: /Przegląd SEO/ }),
  ).toHaveAttribute("href", "https://meet.google.com/example");
});

test("critical incidents appear above the schedule, with separate tickets", async ({
  page,
}) => {
  await page.route("**/api/overview?*", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.issues = [
      {
        source: "cms",
        client: 1,
        reference: "checkout",
        title: "Koszyk niedostępny",
        severity: "critical",
      },
      {
        source: "google",
        client: 1,
        reference: "slow",
        title: "Opóźniony import",
        severity: "warning",
      },
      {
        source: "ticket",
        client: 1,
        reference: "t-1",
        title: "Zgłoszenie 1",
        severity: "info",
        url: "https://example.com/t/1",
      },
    ];
    json.hooks = 1;
    await route.fulfill({ json });
  });
  await page.goto("/#home");
  const alert = page.getByText("Koszyk niedostępny");
  await expect(alert).toBeVisible();
  expect((await alert.boundingBox())!.y).toBeLessThan(
    (await page.locator(".personal-calendar").boundingBox())!.y,
  );
  await expect(
    page.getByRole("link", { name: /Zgłoszenie 1/ }),
  ).toHaveAttribute("href", "https://example.com/t/1");
  await page.getByRole("button", { name: /Alerty.*1/ }).click();
  await expect(page.getByText("Opóźniony import")).toBeVisible();
  await expect(alert).toBeVisible();
  await alert.click();
  await expect(page).toHaveURL(/#client\/1$/);
});
