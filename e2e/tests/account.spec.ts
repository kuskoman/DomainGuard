import { expect, PASSWORD, test, uniqueDomain, uniqueEmail } from "../support/fixtures";

const NEW_PASSWORD = "newTestPassword";

test("a new user signs up, logs out and logs in again", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/");
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("No domains yet.")).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/domains");

  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByText(email, { exact: true }).last()).toBeVisible();
});

test("an email can be used only once", async ({ user, page }) => {
  await page.goto("/user/register");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toHaveText("User with this email already exists");
});

test("login does not reveal whether an account exists", async ({ user }) => {
  await user.logIn("wrongPassword");
  await expect(user.page.getByRole("alert")).toHaveText("Invalid credentials");
  await user.logIn("wrongPassword", uniqueEmail());
  await expect(user.page.getByRole("alert")).toHaveText("Invalid credentials");
});

test("a copied token does not work after logout", async ({ user, page }) => {
  await user.page.goto("/domains");
  const token = await user.page.evaluate(() => localStorage.getItem("accessToken")!);
  await user.logOut();

  await page.goto("/");
  await page.evaluate((value) => localStorage.setItem("accessToken", value), token);
  await page.goto("/domains");
  await expect(page).toHaveURL(/user\/login/);
});

test("profile is saved", async ({ user }) => {
  await user.page.goto("/user");
  await user.page.getByLabel("First name").fill("Zażółć");
  await user.page.getByLabel("Last name").fill("<b>Gęślą</b>");
  await user.page.getByRole("button", { name: "Save profile" }).click();
  await expect(user.page.getByText("Profile saved.")).toBeVisible();

  await user.page.reload();
  await expect(user.page.getByLabel("First name")).toHaveValue("Zażółć");
  await expect(user.page.getByLabel("Last name")).toHaveValue("<b>Gęślą</b>");
});

test("password change logs out other devices and replaces the old password", async ({ user }) => {
  const otherDevice = await user.openAnotherDevice();

  await user.page.goto("/user");
  await user.page.getByLabel("Current password").fill(PASSWORD);
  await user.page.getByLabel("New password").fill(NEW_PASSWORD);
  await user.page.getByRole("button", { name: "Change password" }).click();
  await expect(user.page.getByText("Password changed.")).toBeVisible();

  await otherDevice.page.reload();
  await expect(otherDevice.page).toHaveURL(/user\/login/);
  await otherDevice.logIn(PASSWORD);
  await expect(otherDevice.page.getByRole("alert")).toHaveText("Invalid credentials");
  await otherDevice.logIn(NEW_PASSWORD);
  await expect(otherDevice.page).toHaveURL("/domains");

  await user.page.reload();
  await expect(user.page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
});

test("another device can be logged out remotely", async ({ user }) => {
  const otherDevice = await user.openAnotherDevice();

  await user.page.goto("/user");
  const sessions = user.page.getByRole("list", { name: "Sessions" }).getByRole("listitem");
  await expect(sessions).toHaveCount(2);
  await sessions.getByRole("button", { name: "Log out" }).click();
  await expect(sessions).toHaveText([/This device/]);

  await otherDevice.page.reload();
  await expect(otherDevice.page).toHaveURL(/user\/login/);
});

test("all devices can be logged out at once", async ({ user }) => {
  const otherDevice = await user.openAnotherDevice();

  await user.page.goto("/user");
  await user.page.getByRole("button", { name: "Log out everywhere" }).click();
  await expect(user.page).toHaveURL("/user/login");
  await otherDevice.page.reload();
  await expect(otherDevice.page).toHaveURL(/user\/login/);
});

test("a deleted account cannot be used, and its domains are available for others", async ({ user, createUser }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);

  await user.page.goto("/user");
  await user.page.getByRole("button", { name: "Delete account" }).click();
  const dialog = user.page.getByRole("dialog");
  await dialog.getByLabel("Confirm with your password").fill("wrongPassword");
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(dialog.getByText("Wrong password.")).toBeVisible();
  await dialog.getByLabel("Confirm with your password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(user.page).toHaveURL("/");

  await user.logIn();
  await expect(user.page.getByRole("alert")).toHaveText("Invalid credentials");

  const otherUser = await createUser();
  await otherUser.openNewDomain(domain);
});
