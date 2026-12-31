import { createDomain, expect, fillLoginForm, PASSWORD, registerUser, test } from "./fixtures";

test("receives notifications in real time", async ({ page, request, loggedUser }) => {
  const webSocketConnected = page.waitForEvent("console", (message) => message.text() === "WebSocket connected.");
  await page.goto("/notifications");
  await webSocketConnected;

  const { name } = await createDomain(request, loggedUser);
  await expect(page.getByText(`Domain ${name} is expiring on`).first()).toBeVisible();
  await expect(page.getByText(`Certificate for www.${name} is expiring on`).first()).toBeVisible();
});

test("marks all notifications as read", async ({ page, request, loggedUser }) => {
  const { name } = await createDomain(request, loggedUser);
  const markAll = page.getByRole("main").getByRole("button", { name: "Mark All as Read" });
  await expect(async () => {
    await page.goto("/notifications");
    await expect(page.getByText(`Certificate for ${name} is expiring on`).first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await expect(markAll).toBeEnabled();
  await markAll.click();
  await expect(markAll).toBeDisabled();
});

test("clears notifications after logout", async ({ page, request, loggedUser }) => {
  test.fail(true, "BUG: logout does not call clearNotifications, so the next user sees them");
  const { name } = await createDomain(request, loggedUser);
  await expect(async () => {
    await page.goto("/notifications");
    await expect(page.getByText(`Domain ${name} is expiring on`).first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/");
  await page
    .getByRole("banner")
    .getByRole("button")
    .filter({ has: page.locator(".mdi-bell") })
    .click();
  await expect(page.getByText("No notifications available.")).toBeVisible();
});

test("fetches unread notifications after login", async ({ page, request }) => {
  test.fail(true, "BUG: notifications are fetched only when the app bar is mounted, before the user logs in");
  const user = await registerUser(request);
  const { name } = await createDomain(request, user);
  await expect
    .poll(async () => {
      const response = await request.get("http://localhost:3100/api/notifications/unread", {
        headers: { Authorization: `Bearer ${user.accessToken}` },
      });
      return (await response.json()).length;
    })
    .toBeGreaterThan(0);

  await fillLoginForm(page, user.email, PASSWORD);
  await expect(page).toHaveURL("/user/profile");
  await page
    .getByRole("banner")
    .getByRole("button")
    .filter({ has: page.locator(".mdi-bell") })
    .click();
  await expect(page.getByText(`Domain ${name} is expiring on`).first()).toBeVisible();
});
