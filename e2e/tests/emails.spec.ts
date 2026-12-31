import { expect, getLink, PASSWORD, test, uniqueDomain, uniqueEmail, waitForEmail } from "../support/fixtures";

const NEW_PASSWORD = "newTestPassword";

test("a forgotten password can be changed with a link from an email", async ({ user, page }) => {
  await page.goto("/user/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send a link" }).click();
  const link = getLink(await waitForEmail(user.email, "Reset your DomainGuard password"));

  await page.goto(link);
  await page.getByLabel("New password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page).toHaveURL("/user/login");

  // other devices are logged out, and the old password does not work
  await user.page.goto("/domains");
  await expect(user.page).toHaveURL(/user\/login/);
  await user.logIn(PASSWORD);
  await expect(user.page.getByRole("alert")).toHaveText("Invalid credentials");
  await user.logIn(NEW_PASSWORD);
  await expect(user.page).toHaveURL("/domains");

  await page.goto("/");
  await page.goto(link);
  await page.getByLabel("New password").fill("anotherPassword");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("alert")).toContainText("The link is invalid or expired");
});

test("password reset does not reveal whether an account exists", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/user/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send a link" }).click();
  await expect(page.getByText(`If ${email} has an account`)).toBeVisible();
});

test("expiring domains are sent to a confirmed address", async ({ user }) => {
  await user.page.goto(getLink(await waitForEmail(user.email, "Confirm your email address")));
  await expect(user.page.getByRole("heading", { name: "Email confirmed" })).toBeVisible();

  const domain = uniqueDomain("expires-5d-");
  await user.addDomain(domain);
  await expect(user.row(domain)).toContainText("5 days");
  const { text } = await waitForEmail(user.email, "expiring");
  expect(text).toContain(`Domain ${domain} is expiring on`);
});
