import { randomUUID } from "node:crypto";
import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";

const API_URL = "http://localhost:3100";

export const PASSWORD = "testPassword";

export const uniqueEmail = () => `${randomUUID()}@example.com`;
export const uniqueDomain = () => `${randomUUID()}.com`;

export interface User {
  email: string;
  accessToken: string;
}

export const registerUser = async (request: APIRequestContext): Promise<User> => {
  const email = uniqueEmail();
  const response = await request.post(`${API_URL}/api/users/register`, { data: { email, password: PASSWORD } });
  expect(response.ok()).toBeTruthy();
  const { accessToken } = await response.json();
  return { email, accessToken };
};

export const createDomain = async (request: APIRequestContext, user: User): Promise<{ id: string; name: string }> => {
  const response = await request.post(`${API_URL}/api/domains`, {
    data: { name: uniqueDomain() },
    headers: { Authorization: `Bearer ${user.accessToken}` },
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
};

export const fillLoginForm = async (page: Page, email: string, password: string) => {
  await page.goto("/user/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("main").getByRole("button", { name: "Login" }).click();
};

/** `page` talks to the e2e backend, `loggedUser` additionally starts the test with an active session. */
export const test = base.extend<{ loggedUser: User }>({
  page: async ({ page }, use) => {
    // the same mechanism is used by frontend/.docker/docker-entrypoint.sh
    await page.route("**/env.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.__environment = ${JSON.stringify({ API_URL })};`,
      })
    );
    await use(page);
  },
  loggedUser: async ({ page, request }, use) => {
    const user = await registerUser(request);
    await page.goto("/");
    await page.evaluate((token) => localStorage.setItem("accessToken", token), user.accessToken);
    await use(user);
  },
});

export { expect };
