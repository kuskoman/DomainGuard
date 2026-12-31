import type { AdminUser } from "../src/api/interfaces/admin.responses";
import { expect, test } from "./fixtures";
import { createDomain, daysFromNow } from "./mockApi";

const createUser = (id: string, email: string): AdminUser => ({
  id,
  email,
  firstName: null,
  lastName: null,
  role: "USER",
  createdAt: daysFromNow(-10),
  domains: 2,
});

test.use({ isLoggedIn: true });

test.beforeEach(({ api }) => {
  api.user.role = "ADMIN";
  api.users = [createUser("user-1", api.user.email), createUser("user-2", "anna@example.com")];
});

test("is hidden from regular users", async ({ page, api }) => {
  api.user.role = "USER";
  for (const path of ["/admin", "/admin/users", "/admin/domains"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/domains");
  }
  await expect(page.getByRole("link", { name: "Admin" })).toBeHidden();
});

test("overview shows failed jobs and retries them", async ({ page, api }) => {
  api.queue.counts.failed = 1;
  api.queue.failedJobs = [
    { id: "1", name: "refresh-domain", data: {}, failedReason: "crt.sh error", failedAt: daysFromNow(-1) },
  ];
  await page.goto("/domains");
  await page.getByRole("link", { name: "Admin" }).click();

  await expect(page.getByText("1 worker is running.")).toBeVisible();
  await expect(page.getByRole("cell", { name: "crt.sh error" })).toBeVisible();
  await page.getByRole("button", { name: "Retry failed jobs" }).click();
  await expect(page.getByRole("cell", { name: "crt.sh error" })).toBeHidden();
});

test("overview warns when no worker is running", async ({ page, api }) => {
  api.queue.workers = 0;
  await page.goto("/admin");
  await expect(page.getByText("No worker is running")).toBeVisible();
});

test("users can be promoted and deleted, except the current one", async ({ page }) => {
  await page.goto("/admin/users");
  await expect(page.getByRole("row", { name: /jan@example\.com/ })).toContainText("This is you");

  const row = page.getByRole("row", { name: /anna@example\.com/ });
  await row.getByRole("button", { name: "Make admin" }).click();
  await expect(row.getByRole("button", { name: "Revoke admin" })).toBeVisible();

  await row.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete user" }).click();
  await expect(row).toBeHidden();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("lists can be searched and paginated", async ({ page, api }) => {
  api.users = Array.from({ length: 45 }, (_, index) => createUser(`${index}`, `user-${index}@example.com`));
  await page.goto("/admin/users");
  await expect(page.getByText("Page 1 of 3")).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("cell", { name: "user-20@example.com" })).toBeVisible();

  await page.getByLabel("Search by email").fill("user-44");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByLabel("Search by email").fill("nobody");
  await expect(page.getByText("No users found.")).toBeVisible();
});

test("domains of all users can be deleted", async ({ page, api }) => {
  api.domains = [createDomain("example.com", 5)];
  await page.goto("/admin/domains");
  const row = page.getByRole("row", { name: /example\.com/ });
  await expect(row).toContainText("owner@example.com");
  await expect(row).toContainText("5 days");
  await row.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete domain" }).click();
  await expect(page.getByText("No domains found.")).toBeVisible();
});
