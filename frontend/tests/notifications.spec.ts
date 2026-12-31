import type { Notification } from "../src/stores/notifications";
import { expect, test } from "./fixtures";
import { daysFromNow } from "./mockApi";

const createNotification = (id: string, daysAgo: number): Notification => ({
  id,
  message: `Message ${id}`,
  topic: "DOMAIN_EXPIRATION",
  status: "UNREAD",
  createdAt: daysFromNow(-daysAgo),
});

test.use({ isLoggedIn: true });

test.beforeEach(({ api }) => {
  api.notifications = [createNotification("1", 5), createNotification("2", 1), createNotification("3", 3)];
});

test("are listed from the newest and can be marked as read", async ({ page }) => {
  await page.goto("/notifications");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveText([/Message 2/, /Message 3/, /Message 1/]);

  const link = page.getByRole("link", { name: "Notifications" });
  await expect(link).toContainText("3 unread");
  await page.getByRole("button", { name: "Mark as read", exact: true }).first().click();
  await expect(link).toContainText("2 unread");
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(link).toHaveText("Notifications");
  await expect(page.getByRole("button", { name: /Mark/ })).toHaveCount(0);
});

test("are not kept for the next user after logout", async ({ page }) => {
  await page.goto("/notifications");
  await expect(page.getByText("Message 1")).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Notifications" })).toBeHidden();
});
