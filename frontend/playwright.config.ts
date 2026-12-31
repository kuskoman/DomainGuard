import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

const PORT = 4100;

/**
 * Tests the frontend alone, the API is mocked in tests/mockApi.ts.
 * Tests of the whole application are in the e2e directory of the repository.
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: "layout.spec.ts" },
  ],
  webServer: {
    command: `yarn build-only && yarn preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
  },
});
