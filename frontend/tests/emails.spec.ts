import { expect, test } from "./fixtures";

const NEW_PASSWORD = "newTestPassword";

test.describe("password reset", () => {
  test("link can be requested from the login page", async ({ page, api }) => {
    await page.goto("/user/login");
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await page.getByRole("button", { name: "Send a link" }).click();
    await expect(page.getByText("Fill in this field.")).toBeVisible();

    await page.getByLabel("Email").fill("jan@example.com");
    await page.getByRole("button", { name: "Send a link" }).click();
    await expect(page.getByText("If jan@example.com has an account, we sent a link to it.")).toBeVisible();
    expect(api.requests).toEqual([{ name: "POST /auth/forgot-password", body: { email: "jan@example.com" } }]);
  });

  test("sets a new password, and does not leave the token in the address", async ({ page, api }) => {
    await page.goto(`/user/reset-password#token=${api.emailToken}`);
    await expect(page).toHaveURL("/user/reset-password");
    await page.getByLabel("New password").fill("short");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

    await page.getByLabel("New password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page).toHaveURL("/user/login");
    await expect(page.getByText("Password changed.")).toBeVisible();
    expect(api.requests.at(-1)?.body).toEqual({ token: api.emailToken, password: NEW_PASSWORD });
  });

  test("offers a new link when the old one does not work", async ({ page }) => {
    await page.goto("/user/reset-password#token=old");
    await page.getByLabel("New password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByRole("alert")).toContainText("The link is invalid or expired");
    await page.getByRole("link", { name: "Send a new link" }).click();
    await expect(page).toHaveURL("/user/forgot-password");
  });
});

test.describe("email confirmation", () => {
  test.use({ isLoggedIn: true });

  test.beforeEach(({ api }) => {
    api.user.isEmailVerified = false;
  });

  test("link can be sent again", async ({ page, api }) => {
    await page.goto("/domains");
    await page.getByRole("button", { name: "Send it again" }).click();
    await expect(page.getByText("Email sent.")).toBeVisible();
    expect(api.requests.map(({ name }) => name)).toContain("POST /users/me/verification-email");
  });

  test("hides the reminder", async ({ page, api }) => {
    await page.goto(`/user/verify-email#token=${api.emailToken}`);
    await expect(page.getByRole("heading", { name: "Email confirmed" })).toBeVisible();
    await expect(page.getByRole("complementary")).toBeHidden();
  });

  test("explains that the link does not work", async ({ page }) => {
    await page.goto("/user/verify-email#token=old");
    await expect(page.getByRole("alert")).toContainText("The link is invalid or expired");
  });
});

test.describe("notification emails", () => {
  test.use({ isLoggedIn: true });

  test("can be turned off", async ({ page, api }) => {
    await page.goto("/user");
    const checkbox = page.getByRole("checkbox", { name: "Email me" });
    await expect(checkbox).toBeChecked();
    await checkbox.uncheck();
    await expect(page.getByText("Notification settings saved.")).toBeVisible();
    expect(api.user.emailNotifications).toBe(false);
  });

  test("stay enabled when saving fails", async ({ page, api }) => {
    api.overrides["PATCH /users/me"] = { status: 500 };
    await page.goto("/user");
    const checkbox = page.getByRole("checkbox", { name: "Email me" });
    await checkbox.click();
    await expect(page.getByText("The server is not responding")).toBeVisible();
    await expect(checkbox).toBeChecked();
  });
});
