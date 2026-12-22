import type { Page } from "@playwright/test";

export async function selectCompany(page: Page, name: string) {
  const picker = page.locator(".company-picker");
  await picker.getByRole("combobox").click();
  await picker.getByRole("option", { name, exact: true }).click();
}
