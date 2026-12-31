import { expect, test } from "./fixtures";
import { PASSWORD } from "./mockApi";

test.describe("logging in", () => {
  test("opens domains and remembers the session", async ({ page }) => {
    await page.goto("/user/login");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL("/domains");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Domains" })).toBeVisible();
  });

  test("shows invalid credentials", async ({ page }) => {
    await page.goto("/user/login");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByRole("alert")).toHaveText("Invalid credentials");
    await expect(page).toHaveURL("/user/login");
  });

  test("shows that the server is not available", async ({ page, api }) => {
    api.overrides["POST /auth/login"] = { status: 502 };
    await page.goto("/user/login");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByRole("alert")).toContainText("The server is not responding");
  });

  test("returns to the requested page", async ({ page }) => {
    await page.goto("/notifications");
    await expect(page).toHaveURL("/user/login?redirect=/notifications");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page).toHaveURL("/notifications");
  });

  test("never redirects to another site", async ({ page }) => {
    await page.goto("/user/login?redirect=//evil.example.com");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    expect(new URL(page.url()).hostname).toBe("localhost");
  });
});

test.describe("signing up", () => {
  test("creates an account", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Create account" }).click();
    await page.getByLabel("Email").fill("new@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL("/domains");
  });

  test("validates the form before sending it", async ({ page, api }) => {
    await page.goto("/user/register");
    await page.getByLabel("Email").fill("invalid");
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    expect(api.requests).toEqual([]);
  });

  test("shows errors from the API", async ({ page, api }) => {
    const message = "User with this email already exists";
    api.overrides["POST /users/register"] = { status: 400, body: { message } };
    await page.goto("/user/register");
    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("alert")).toHaveText(message);
  });
});

test.describe("session", () => {
  test.use({ isLoggedIn: true });

  test("is deleted from the server on logout", async ({ page, api }) => {
    await page.goto("/domains");
    await page.getByRole("button", { name: "Log out" }).click();

    await expect(page).toHaveURL("/user/login");
    expect(api.requests.map(({ name }) => name)).toContain("DELETE /sessions/current");
    await page.goto("/domains");
    await expect(page).toHaveURL(/user\/login/);
  });

  test("that expired sends the user to the login page", async ({ page, api }) => {
    api.isSessionValid = false;
    await page.goto("/domains");
    await expect(page).toHaveURL(/user\/login/);
    await expect(page.getByRole("button", { name: "Log out" })).toBeHidden();
  });
});
