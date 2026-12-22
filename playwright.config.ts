import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: {
    channel: "chrome",
    baseURL: process.env.CRM_TEST_URL || "http://127.0.0.1:8000",
    locale: "pl-PL",
  },
  workers: 1,
  timeout: 30000,
});
