import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: { channel: "chrome", baseURL: "http://127.0.0.1:8000", locale: "pl-PL" },
  workers: 1,
  timeout: 30000,
});
