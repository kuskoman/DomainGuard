import { expect, fillLoginForm, PASSWORD, registerUser, test, uniqueEmail } from "./fixtures";

test.describe("Registration", () => {
  test("registers a user and opens the profile", async ({ page }) => {
    const email = uniqueEmail();
    await page.goto("/");
    await page.getByRole("link", { name: "Get Started" }).click();
    await expect(page).toHaveURL("/user/register");

    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm Password").fill(PASSWORD);
    await page.getByRole("main").getByRole("button", { name: "Register" }).click();

    await expect(page).toHaveURL("/user/profile");
    await expect(page.getByText("User registered successfully!")).toBeVisible();
    await expect(page.getByRole("main")).toContainText(email);
  });

  test("does not allow to submit an invalid form", async ({ page }) => {
    await page.goto("/user/register");
    const submit = page.getByRole("main").getByRole("button", { name: "Register" });

    await page.getByLabel("Email").fill("invalid");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm Password").fill("different");

    await expect(page.getByText("E-mail must be valid.")).toBeVisible();
    await expect(page.getByText("Min 6 characters.")).toBeVisible();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    await expect(submit).toBeDisabled();
  });
});

test.describe("Login", () => {
  test("logs in, keeps the session after reload and logs out", async ({ page, request }) => {
    const { email } = await registerUser(request);
    await fillLoginForm(page, email, PASSWORD);
    await expect(page).toHaveURL("/user/profile");

    await page.reload();
    await expect(page.getByRole("main")).toContainText(email);

    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Login" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("accessToken"))).toBeNull();
  });

  test("shows an error for an invalid password", async ({ page, request }) => {
    const { email } = await registerUser(request);
    await fillLoginForm(page, email, "wrongPassword");
    await expect(page.getByText("Invalid email or password")).toBeVisible();
  });

  test("shows an error for an unknown email", async ({ page }) => {
    test.fail(true, "BUG: backend responds with 404 instead of 401, so a raw axios error is displayed");
    await fillLoginForm(page, uniqueEmail(), PASSWORD);
    await expect(page.getByText("Invalid email or password")).toBeVisible();
  });

  test("redirects anonymous users from protected pages", async ({ page }) => {
    test.fail(true, "BUG: there is no navigation guard, protected pages are displayed with failed requests");
    await page.goto("/domains");
    await expect(page).toHaveURL(/\/user\/login/);
  });
});

test("deletes another session from the profile", async ({ page, request, loggedUser }) => {
  await request.post("http://localhost:3100/api/auth/login", { data: { email: loggedUser.email, password: PASSWORD } });
  await page.goto("/user/profile");

  const sessions = page.getByRole("listitem").filter({ hasText: "Session ID" });
  await expect(sessions).toHaveCount(2);
  await sessions.last().getByRole("button").click();

  await expect(page.getByText("Session deleted successfully.")).toBeVisible();
  await expect(sessions).toHaveCount(1);
});
