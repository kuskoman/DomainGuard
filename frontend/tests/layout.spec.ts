import { expect, test } from "./fixtures";
import { createCertificate, createDomain, daysFromNow } from "./mockApi";

const LONG_NAME = `${"very-long-subdomain-".repeat(3)}name.example.com`;

test.use({ isLoggedIn: true });

test.beforeEach(({ api }) => {
  api.user.role = "ADMIN";
  api.user.email = `${"long".repeat(12)}@example.com`;
  api.domains = [
    createDomain(LONG_NAME, 5, [createCertificate(`www.${LONG_NAME}`, 3), createCertificate("example.com", 80)]),
    createDomain("example.com", 23),
    createDomain("example.org", 250),
    createDomain("example.net", null),
  ];
  api.users = [
    { ...api.user, createdAt: daysFromNow(-10), domains: 1 },
    { ...api.user, id: "user-2", email: "anna@example.com", createdAt: daysFromNow(-10), domains: 3 },
  ];
  api.notifications = [
    {
      id: "1",
      message: `Domain ${LONG_NAME} is expiring`,
      topic: "DOMAIN_EXPIRATION",
      status: "UNREAD",
      createdAt: daysFromNow(-1),
    },
  ];
});

const pages = {
  home: "/",
  domains: "/domains",
  domain: `/domains/domain-${LONG_NAME}`,
  certificate: `/certificates/certificate-www.${LONG_NAME}`,
  notifications: "/notifications",
  account: "/user",
  admin: "/admin",
  "admin-users": "/admin/users",
  "admin-domains": "/admin/domains",
};

for (const [name, path] of Object.entries(pages)) {
  test(`${name} page fits the screen without errors`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("load");

    // window.innerWidth cannot be used, because mobile browsers extend it to fit the content
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expect(page.getByRole("button", { name: "Log out", exact: true }).first()).toBeInViewport({ ratio: 1 });
    expect(errors).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  });
}
