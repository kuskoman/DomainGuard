import { type Actor, expect, test, uniqueDomain } from "../support/fixtures";

const findUser = async ({ page }: Actor, email: string) => {
  await page.goto("/admin/users");
  await page.getByLabel("Search by email").fill(email);
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(row).toBeVisible();
  return row;
};

test("the panel is available only for admins", async ({ user, admin }) => {
  await user.page.goto("/admin");
  await expect(user.page).toHaveURL("/domains");
  await expect(user.page.getByRole("link", { name: "Admin" })).toBeHidden();

  await admin.page.goto("/domains");
  await admin.page.getByRole("link", { name: "Admin" }).click();
  await expect(admin.page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(admin.page.getByText("1 worker is running.")).toBeVisible();
});

test("admin role is granted and revoked immediately", async ({ user, admin }) => {
  const row = await findUser(admin, user.email);
  await row.getByRole("button", { name: "Make admin" }).click();
  await expect(row.getByRole("button", { name: "Revoke admin" })).toBeVisible();
  await user.page.goto("/admin/users");
  await expect(user.page.getByRole("heading", { name: "Users" })).toBeVisible();

  await row.getByRole("button", { name: "Revoke admin" }).click();
  await expect(row.getByRole("button", { name: "Make admin" })).toBeVisible();
  await user.page.goto("/admin/users");
  await expect(user.page).toHaveURL("/domains");
});

test("admins cannot change their own account", async ({ admin }) => {
  const row = await findUser(admin, admin.email);
  await expect(row).toContainText("This is you");
  await expect(row.getByRole("button")).toHaveCount(0);
});

test("a deleted user is logged out and cannot log in", async ({ user, admin }) => {
  await user.page.goto("/domains");
  const row = await findUser(admin, user.email);
  await row.getByRole("button", { name: "Delete" }).click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Delete user" }).click();
  await expect(admin.page.getByText("No users found.")).toBeVisible();

  await user.page.reload();
  await expect(user.page).toHaveURL(/user\/login/);
  await user.logIn();
  await expect(user.page.getByRole("alert")).toHaveText("Invalid credentials");
});

test("domains of all users can be found by their owner and deleted", async ({ user, admin }) => {
  const domain = uniqueDomain("expires-45d-");
  await user.openNewDomain(domain);

  await admin.page.goto("/admin/domains");
  await admin.page.getByLabel("Search by domain or owner").fill(user.email);
  const row = admin.page.getByRole("row").filter({ hasText: domain });
  await expect(row).toContainText(user.email);
  await expect(row).toContainText("45 days");
  await row.getByRole("button", { name: "Delete" }).click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Delete domain" }).click();
  await expect(admin.page.getByText("No domains found.")).toBeVisible();

  await user.page.reload();
  await expect(user.page.getByRole("heading", { name: "Domain not found" })).toBeVisible();
});
