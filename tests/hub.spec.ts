import { test, expect } from "@playwright/test";
test("hub, calendar, messenger and CSV", async ({ page }) => {
  await page.goto("/#home");
  const create = page.locator(".quick-hub>.btn");
  await create.click();
  await page.screenshot({ path: "test-results/create.png" });
  await page.locator(".hub-menu").getByText("Zadanie").click();
  await expect(page.locator("dialog .task-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await create.click();
  await page.locator(".hub-menu").getByText("Spotkanie").click();
  await expect(page.getByLabel("Dodaj Google Meet")).toBeChecked();
  await page.getByLabel("Tytuł").fill("Spotkanie kontrolne");
  await page.locator("dialog .primary").click();
  await page.getByText("Otwórz kalendarz").click();
  await expect(
    page.locator(".agenda-item").getByText("Spotkanie kontrolne"),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.locator(".agenda-item").getByText("Spotkanie kontrolne"),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/calendar.png" });
  await page.locator(".agenda-item .link").last().click();
  await page.getByLabel("Tytuł").fill("Nowy termin");
  await page.locator("dialog .primary").click();
  await expect(page.locator(".agenda-item")).toContainText("Nowy termin");
  await page.locator(".hub-chat").click();
  await expect(page.locator(".chat-dock .chat")).toBeVisible();
  await page.locator(".hub-chat").click();
  await page.goto("/#client/1/google");
  await expect(page.getByText("Uruchom test")).toBeVisible();
  await page.screenshot({ path: "test-results/googletab.png" });
  await page.getByText("Frazy", { exact: true }).click();
  await page
    .getByLabel("Import fraz")
    .setInputFiles({
      name: "planner.csv",
      mimeType: "text/csv",
      buffer: Buffer.from('Keyword;Volume\n"łóżko drewniane";33'),
    });
  await expect(page.locator(".google-panel table")).toContainText(
    "łóżko drewniane",
  );
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(500);
  await create.click();
  await page.screenshot({ path: "test-results/mobilehub.png" });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
});
test("Google Calendar writes Meet only after submit", async ({ page }) => {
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
  const writes: any[] = [];
  await page.route("https://www.googleapis.com/calendar/**", (route) => {
    if (route.request().method() === "POST")
      writes.push(route.request().postDataJSON());
    return route.fulfill({
      json: { hangoutLink: "https://meet.google.com/example", items: [] },
    });
  });
  await page.goto("/#home");
  await page.locator(".quick-hub>.btn").click();
  await page.locator(".hub-menu").getByText("Spotkanie").click();
  await page.getByLabel("Tytuł").fill("Zaproszenie");
  expect(writes.length).toBe(0);
  await page.locator("dialog .primary").click();
  await expect(page.getByText("Dołącz do Google Meet")).toBeVisible();
  expect(
    writes[0].conferenceData.createRequest.conferenceSolutionKey.type,
  ).toBe("hangoutsMeet");
  await page.keyboard.press("Escape");
  await page.route("https://tagmanager.googleapis.com/**", (route) => {
    const path = route.request().url();
    return route.fulfill({
      json: path.endsWith("/accounts")
        ? { account: [{ name: "CRM", path: "accounts/1" }] }
        : path.endsWith("containers")
          ? {
              container: [
                {
                  name: "Domena",
                  publicId: "GTM-123",
                  path: "accounts/1/containers/2",
                },
              ],
            }
          : { tag: [{ name: "Google Analytics Tag", type: "ga4" }] },
    });
  });
  await page.route(
    "https://mybusinessaccountmanagement.googleapis.com/**",
    (r) =>
      r.fulfill({
        json: { accounts: [{ name: "accounts/1", accountName: "Test" }] },
      }),
  );
  const edits: any[] = [];
  await page.route(
    "https://mybusinessbusinessinformation.googleapis.com/**",
    (r) => {
      if (r.request().method() === "PATCH")
        edits.push(r.request().postDataJSON());
      return r.fulfill({
        json: { locations: [{ title: "Sklep Kraków", name: "locations/5" }] },
      });
    },
  );
  await page.goto("/#client/1/google");
  await page.getByText("Tag Manager", { exact: true }).click();
  await page.getByText("Połącz Tag Manager").click();
  await page.getByLabel("Kontener GTM").selectOption("accounts/1/containers/2");
  await expect(page.getByText("Google Analytics Tag")).toBeVisible();
  await page.getByText("Wizytówki", { exact: true }).click();
  await page.getByText("Pobierz wizytówki").click();
  await page.getByLabel(/Sklep Kraków/).check();
  await page.getByLabel("Telefon", { exact: true }).fill("123456789");
  expect(edits.length).toBe(0);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Zapisz w Google").click();
  await expect(page.getByText(/Wysłano zmiany/)).toBeVisible();
  expect(edits).toEqual([{ phoneNumbers: { primaryPhone: "123456789" } }]);
});
