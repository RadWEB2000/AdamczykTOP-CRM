import { test, expect } from "@playwright/test";
import { selectCompany } from "./company";

test("proposal totals, PDF layout, saved records, filters and revisions", async ({
  page,
}) => {
  const label = "E2E " + Date.now();
  const ids = new Set<number>();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", async (r) => {
    if (
      r.url().endsWith("/api/offers") &&
      r.request().method() === "POST" &&
      r.ok()
    )
      ids.add((await r.json()).id);
  });
  await page.goto("/");
  await page.locator(".seo-nav").getByText("Generator ofert").click();
  const form = page.locator(".offer-layout");
  const save = form.getByRole("button", { name: "Zapisz", exact: true });
  const price = form.locator("[name=price]");
  const sheet = page.locator(".offer-sheet");
  try {
    await form.getByLabel("Klient z CRM").selectOption("1");
    await expect(sheet).toContainText("nordichome.pl");
    await form.locator("[name=title]").fill(label);
    page.once("dialog", (dialog) => dialog.dismiss());
    await selectCompany(page, "3mindset");
    await expect(form.locator("[name=title]")).toHaveValue(label);
    await expect(page.locator(".company-switch")).toHaveAccessibleName(
      "Firma · Wszystkie firmy",
    );
    await price.first().fill("1299,99");
    await price.last().fill("750.50");
    await form.locator("[name=quantity]").last().fill("3");
    await expect(sheet.locator("[data-total=once]")).toHaveText("1299,99 zł");
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2251,50 zł",
    );
    await form.getByRole("button", { name: "Treści SEO", exact: true }).click();
    await price.last().fill("300");
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2551,50 zł",
    );
    await form.locator("[name=notes]").fill("Test oferty SEO");
    await form.locator(".offer-sections summary").click();
    await form.getByLabel("Nagłówek 1").fill("Rekomendacja");
    await form
      .getByLabel("Treść oferty 1")
      .fill("Rozpoczniemy od kategorii mebli.");
    await form.getByLabel("Opis usługi 1").fill("Sprawdzimy linkowanie.");
    await expect(sheet).toContainText("Rozpoczniemy od kategorii mebli.");
    await page.getByRole("button", { name: "Wzór maila" }).click();
    await expect(page.getByLabel("Temat", { exact: true })).toHaveValue(
      label + " – nordichome.pl",
    );
    await expect(page.getByLabel("Treść wiadomości")).toHaveValue(/2551,50/);
    await page
      .getByLabel("Treść wiadomości")
      .fill("Osobna wiadomość do odbiorcy");
    await page.getByText("Wróć do oferty").click();
    await expect(sheet).not.toContainText("Osobna wiadomość");
    await form.locator(".offer-sections summary").click();
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: 980 });
      await page.waitForTimeout(380);
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      if (width === 390) await sheet.scrollIntoViewIfNeeded();
      await page.screenshot({ path: "test-results/crmoffer" + width + ".png" });
    }
    await page.evaluate(() => {
      window.print = () => (document.body.dataset.printed = "yes");
    });
    await page.locator("#print-offer").click();
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".navbar")).toBeHidden();
    await expect(page.locator(".offer-fields")).toBeHidden();
    await expect(sheet).toBeVisible();
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: "test-results/crmofferPrint.png" });
    const pdf = await page.pdf({ preferCSSPageSize: true });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 1440, height: 890 });
    await save.click();
    await expect(form.locator(".offer-manage")).toBeVisible();
    await page.reload();
    await page.getByText("Zapisane", { exact: true }).click();
    await page.locator("dialog input").fill(label);
    await page
      .locator(".offer-archive button")
      .filter({ hasText: label })
      .click();
    await expect(sheet.locator("[data-total=monthly]")).toHaveText(
      "2551,50 zł",
    );
    await expect(sheet).toContainText("Rekomendacja");
    await expect(sheet).toContainText("Sprawdzimy linkowanie.");
    await page.getByRole("button", { name: "Wzór maila" }).click();
    await expect(page.getByLabel("Treść wiadomości")).toHaveValue(
      "Osobna wiadomość do odbiorcy",
    );
    await page.getByText("Przywróć wzór z oferty").click();
    await expect(page.getByLabel("Treść wiadomości")).toHaveValue(/2551,50/);
    await page.getByText("Wróć do oferty").click();
    await price.first().fill("2500");
    await save.click();
    await expect(form.getByText("Zapisano", { exact: true })).toBeVisible();
    await form.getByText("Utwórz kopię").click();
    await expect(form.locator(".offer-manage")).toHaveCount(0);
    await save.click();
    await expect(form.locator(".offer-manage")).toBeVisible();
    await selectCompany(page, "3mindset");
    await page.getByText("Zapisane", { exact: true }).click();
    await page.locator("dialog input").fill(label);
    await expect(page.locator(".offer-archive")).toHaveText("Brak ofert");
    expect(ids.size).toBe(2);
    expect(errors).toEqual([]);
  } finally {
    for (const id of ids) {
      const path = "/api/offers/" + id;
      const data = await (await page.request.get(path)).json();
      if (data.title === label)
        await page.request.delete(path + "?revision=" + data.revision, {
          headers: { "X-CRM": "1" },
        });
    }
  }
});

test("SEO package and direct PDF download", async ({ page }, testInfo) => {
  await page.goto("/#offers");
  const form = page.locator(".offer-layout");
  await form.locator("[name=recipient]").fill("Pracownia Podłóg");
  await form.locator("[name=domain]").fill("pracownia-podlog.example");
  await form.locator(".offer-sections summary").click();
  await form
    .getByLabel("Nagłówek 1")
    .fill("Od wyszukania podłogi do zamówienia próbki");
  await form
    .getByLabel("Treść oferty 1")
    .fill(
      "Proponujemy zacząć od desek dębowych i paneli winylowych. Osoba, która wpisuje w Google „deska dębowa na ogrzewanie podłogowe”, powinna trafić na pasujące modele, porównać parametry i od razu móc zamówić próbkę.",
    );
  await form.getByLabel("Nagłówek 2").fill("Pierwszy miesiąc");
  await form
    .getByLabel("Treść oferty 2")
    .fill(
      "Sprawdzimy, które kategorie Google pokazuje kupującym i czy filtry sklepu tworzą konkurujące ze sobą strony. Po audycie otrzymają Państwo listę poprawek i plan prac dla pierwszych 10 podstron.",
    );
  await form
    .getByLabel("Treść oferty 3")
    .fill(
      "Uzupełnimy opisy kategorii o informacje o montażu, odporności na wilgoć i pielęgnacji. Z poradników poprowadzimy klientów wprost do produktów odpowiednich do ich pomieszczeń.",
    );
  await form
    .getByLabel("Dodaj gotową sekcję")
    .selectOption({ label: "Jak zmierzymy efekty" });
  await expect(page.locator(".offer-sheet")).toContainText(
    "Jak zmierzymy efekty",
  );
  await form
    .getByLabel("Pakiet SEO", { exact: true })
    .selectOption("No 2 E-com");
  await expect(form.locator("[name=service]")).toHaveCount(2);
  await expect(form.getByLabel("Opis usługi 2")).toHaveValue(
    /20\s000 znaków.*10 podstron/,
  );
  await form.locator("[name=price]").first().fill("900");
  await form.locator("[name=price]").last().fill("3800");
  await form
    .locator("[name=notes]")
    .fill(
      "Po akceptacji oferty ustalimy termin rozpoczęcia prac i dostęp do danych sklepu. Na pierwszym spotkaniu wybierzemy kolekcje, które mają największy potencjał sprzedaży.",
    );
  const file = page.waitForEvent("download");
  await form.getByText("Pobierz PDF").click();
  const pdf = await file;
  expect(pdf.suggestedFilename()).toBe("Oferta-pracownia-podlog.example.pdf");
  await pdf.saveAs(testInfo.outputPath("proposal.pdf"));
  expect(await pdf.failure()).toBeNull();
});

test("long proposals and company branding", async ({ page }, testInfo) => {
  await page.goto("/#offers");
  const form = page.locator(".offer-layout");
  await form.locator("[name=recipient]").fill("Klient");
  await form.locator("[name=price]").first().fill("250");
  await form.locator("[name=price]").last().fill("650");
  await form.locator(".offer-sections summary").click();
  await form.getByLabel("W górę 2").click();
  await expect(form.locator(".offer-sheet h3").first()).toHaveText(
    "Od czego zaczniemy",
  );
  await form.getByLabel("Usuń sekcję 2").click();
  await form.getByText("Dodaj sekcję", { exact: true }).click();
  await form.getByLabel("Nagłówek 3").fill("Harmonogram");
  await form
    .getByLabel("Treść oferty 3")
    .fill(
      "Opis planowanych działań i efektów. ".repeat(120) +
        "Koniec harmonogramu.",
    );
  for (const company of ["3mindset", "Baltic Digital"]) {
    await form
      .getByRole("combobox", { name: "Firma", exact: true })
      .selectOption(company);
    await expect(form.locator(".offer-sheet img")).toHaveAttribute(
      "alt",
      company,
    );
    const download = page.waitForEvent("download");
    await form.getByText("Pobierz PDF").click();
    const pdf = await download;
    await pdf.saveAs(testInfo.outputPath(company + ".pdf"));
    expect(await pdf.failure()).toBeNull();
  }
});
