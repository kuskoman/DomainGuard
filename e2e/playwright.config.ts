import { defineConfig, devices } from "@playwright/test";
import { API_URL, backendEnv, FRONTEND_PORT, FRONTEND_URL, HTTPS_PORT } from "./support/config";

const reuseExistingServer = !process.env.CI;
const gracefulShutdown = { signal: "SIGTERM", timeout: 5000 } as const;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 3,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // results of checks made in the background are displayed after a few seconds
  expect: { timeout: 10_000 },
  use: {
    baseURL: FRONTEND_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node support/fakeInternet.mjs",
      env: backendEnv,
      url: `https://localhost:${HTTPS_PORT}/health`,
      ignoreHTTPSErrors: true,
      reuseExistingServer,
      gracefulShutdown,
    },
    {
      command: "node support/startBackend.mjs",
      env: backendEnv,
      url: `${API_URL}/api/health`,
      timeout: 120_000,
      reuseExistingServer,
      gracefulShutdown,
    },
    {
      command: "node support/startFrontend.mjs",
      env: { API_URL, FRONTEND_PORT: String(FRONTEND_PORT) },
      url: FRONTEND_URL,
      timeout: 60_000,
      reuseExistingServer,
      gracefulShutdown,
    },
  ],
});
