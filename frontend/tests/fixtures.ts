import { test as base, expect } from "@playwright/test";
import { MockApi, TOKEN } from "./mockApi";

/** `api` replaces the backend in every test. Use `test.use({ isLoggedIn: true })` to start with an active session. */
export const test = base.extend<{ api: MockApi; isLoggedIn: boolean }>({
  isLoggedIn: [false, { option: true }],
  api: [
    async ({ page, isLoggedIn }, use) => {
      const api = new MockApi();
      await api.install(page);

      if (isLoggedIn) {
        await page.addInitScript((token) => {
          // init script runs on every navigation, but the user can be logged out during a test
          if (sessionStorage.getItem("initialized")) return;
          sessionStorage.setItem("initialized", "true");
          localStorage.setItem("accessToken", token);
        }, TOKEN);
      }
      await use(api);
    },
    { auto: true },
  ],
});

export { expect };
