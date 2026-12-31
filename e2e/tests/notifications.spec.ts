import { expect, test, uniqueDomain } from "../support/fixtures";

const UNREAD = /unread/;

test("the user is notified about an expiring domain in real time, on every device", async ({ user, createUser }) => {
  const otherDevice = await user.openAnotherDevice();
  const otherUser = await createUser();
  for (const { page } of [otherDevice, otherUser]) {
    await page.goto("/notifications");
    await expect(page.getByText("Nothing here.")).toBeVisible();
  }

  const domain = uniqueDomain("expires-5d-");
  await user.addDomain(domain);

  // pages are not reloaded
  await expect(otherDevice.page.getByText(`Domain ${domain} is expiring`)).toBeVisible();
  await expect(user.page.getByRole("link", { name: "Notifications" })).toContainText("1 unread");
  await expect(otherUser.page.getByText("Nothing here.")).toBeVisible();
});

test("the user is notified about an expiring certificate found by the worker", async ({ user }) => {
  const domain = uniqueDomain("expiring-cert-");
  await user.addDomain(domain);
  await user.page.getByRole("link", { name: "Notifications" }).click();

  const notifications = user.page.getByRole("list", { name: "Notifications" }).getByRole("listitem");
  await expect(notifications).toHaveText([new RegExp(`Certificate for soon.${domain} is expiring`)]);
});

test("the same expiration is not reported again after another check", async ({ user }) => {
  const domain = uniqueDomain("expires-5d-");
  await user.openNewDomain(domain);
  const link = user.page.getByRole("link", { name: "Notifications" });
  await expect(link).toContainText("1 unread");

  for (let check = 0; check < 2; check++) {
    const refreshed = user.page.waitForResponse(/domains\/.*\/refresh/);
    await user.page.getByRole("button", { name: "Check now" }).click();
    expect((await refreshed).status()).toBe(201);
  }
  await link.click();
  await expect(user.page).toHaveURL("/notifications");
  await user.page.reload();
  await expect(user.page.getByRole("list", { name: "Notifications" }).getByRole("listitem")).toHaveCount(1);
});

test("read notifications stay read", async ({ user }) => {
  const link = user.page.getByRole("link", { name: "Notifications" });
  await user.addDomain(uniqueDomain("expires-5d-"));
  await expect(link).toContainText("1 unread");
  await user.addDomain(uniqueDomain("expires-6d-"));
  await expect(link).toContainText("2 unread");

  await link.click();
  await user.page.getByRole("button", { name: "Mark as read", exact: true }).first().click();
  await expect(link).toContainText("1 unread");
  await user.page.reload();
  await expect(link).toContainText("1 unread");
  await user.page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(link).not.toContainText(UNREAD);
  await user.page.reload();
  await expect(user.page.getByRole("list", { name: "Notifications" }).getByRole("listitem")).toHaveCount(2);
  await expect(link).not.toContainText(UNREAD);
});
