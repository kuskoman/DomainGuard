import { expect, test } from "./fixtures";
import { daysFromNow, PASSWORD } from "./mockApi";

test.use({ isLoggedIn: true });

test.beforeEach(async ({ page, api }) => {
  api.user.firstName = "Jan";
  api.sessions.push({ sessionId: "session-2", createdAt: daysFromNow(-3) });
  await page.goto("/user");
});

test("profile can be edited", async ({ page, api }) => {
  await expect(page.getByLabel("First name")).toHaveValue("Jan");
  await page.getByLabel("First name").fill("");
  await page.getByLabel("Last name").fill(" Kowalski ");
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page.getByText("Profile saved.")).toBeVisible();
  expect(api.user).toMatchObject({ firstName: null, lastName: "Kowalski" });
});

test("password change logs out other devices", async ({ page }) => {
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password").fill("newTestPassword");
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page.getByText("Password changed.")).toBeVisible();
  await expect(page.getByLabel("New password")).toBeEmpty();
  await expect(page.getByRole("listitem")).toHaveText([/This device/]);
});

test("password is not changed when the current one is wrong", async ({ page }) => {
  await page.getByLabel("Current password").fill("wrong");
  await page.getByLabel("New password").fill("newTestPassword");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("This is not your current password.")).toBeVisible();
});

test("a single session can be logged out", async ({ page, api }) => {
  await page.getByRole("listitem").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("listitem")).toHaveText([/This device/]);
  expect(api.sessions.map(({ sessionId }) => sessionId)).toEqual(["session-1"]);
});

test("all sessions can be logged out", async ({ page }) => {
  await page.getByRole("button", { name: "Log out everywhere" }).click();
  await expect(page).toHaveURL("/user/login");
});

test("account can be deleted only with a valid password", async ({ page }) => {
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByLabel("Confirm with your password").fill("wrong");
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(dialog.getByText("Wrong password.")).toBeVisible();

  await dialog.getByLabel("Confirm with your password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
});

test("profile cannot be edited before it is loaded", async ({ page, api }) => {
  let finishLoading = () => {};
  api.delays["GET /users/me"] = new Promise((resolve) => (finishLoading = resolve));
  await page.reload();
  await expect(page.getByLabel("New password")).toBeVisible();
  await expect(page.getByLabel("First name")).toBeHidden();

  finishLoading();
  await expect(page.getByLabel("First name")).toHaveValue("Jan");
});
