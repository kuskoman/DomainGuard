import { expect, test } from "./fixtures";
import { createCertificate, createDomain, daysFromNow } from "./mockApi";

test.use({ isLoggedIn: true });

test.describe("list", () => {
  test("is sorted by expiration and describes the time left", async ({ page, api }) => {
    api.domains = [
      createDomain("unknown.com", null),
      createDomain("safe.com", 200),
      createDomain("critical.com", 3),
      createDomain("expired.com", -5),
      createDomain("soon.com", 20),
    ];
    await page.goto("/domains");

    const rows = page.getByRole("list", { name: "Domains" }).getByRole("listitem");
    await expect(rows).toHaveText([
      /expired\.com.*Expired/,
      /critical\.com.*3 days/,
      /soon\.com.*20 days/,
      /safe\.com.*200 days/,
      /unknown\.com.*Unknown.*No expiration date found/,
    ]);
    await expect(page.getByText("3 domains need attention in the next 30 days.")).toBeVisible();
  });

  test("explains how to start when it is empty", async ({ page }) => {
    await page.goto("/domains");
    await expect(page.getByText("No domains yet.")).toBeVisible();
  });
});

test.describe("adding", () => {
  test("shows the result of the check when it is ready", async ({ page, api }) => {
    await page.goto("/domains");
    await page.getByLabel("Domain name").fill("https://Example.com/path");
    await page.getByRole("button", { name: "Add domain" }).click();

    const row = page.getByRole("listitem").filter({ hasText: "example.com" });
    await expect(row).toContainText("Checking…");
    await expect(page.getByLabel("Domain name")).toBeEmpty();

    Object.assign(api.domains[0], { expirationDate: daysFromNow(100), lastCheckedAt: daysFromNow(0) });
    await expect(row).toContainText("100 days");
  });

  test("validates the name", async ({ page, api }) => {
    await page.goto("/domains");
    await page.getByLabel("Domain name").fill("not a domain");
    await page.getByRole("button", { name: "Add domain" }).click();

    await expect(page.getByText("Enter a valid domain name")).toBeVisible();
    expect(api.domains).toEqual([]);
  });

  test("shows errors from the API", async ({ page, api }) => {
    api.overrides["POST /domains"] = { status: 409, body: { message: "Domain example.com already exists" } };
    await page.goto("/domains");
    await page.getByLabel("Domain name").fill("example.com");
    await page.getByRole("button", { name: "Add domain" }).click();

    await expect(page.getByText("Domain example.com already exists")).toBeVisible();
  });
});

test.describe("details", () => {
  test("list certificates with failed checks", async ({ page, api }) => {
    api.domains = [
      createDomain("example.com", 100, [
        createCertificate("example.com", 60),
        createCertificate("internal.example.com", null, "Hostname not found"),
        createCertificate("shop.example.com", 2),
      ]),
    ];
    await page.goto("/domains");
    await page.getByRole("link", { name: "example.com" }).click();

    await expect(page.getByRole("heading", { name: "example.com" })).toBeVisible();
    await expect(page.getByRole("list", { name: "SSL certificates" }).getByRole("listitem")).toHaveText([
      /shop\.example\.com.*2 days/,
      /example\.com.*60 days/,
      /internal\.example\.com.*Unknown.*Hostname not found/,
    ]);

    await page.getByRole("link", { name: "shop.example.com" }).click();
    await expect(page.getByRole("heading", { name: "shop.example.com" })).toBeVisible();
  });

  test("allow to find a hostname in a long list", async ({ page, api }) => {
    const certificates = Array.from({ length: 12 }, (_, index) => createCertificate(`host-${index}.example.com`, 90));
    api.domains = [createDomain("example.com", 100, certificates)];
    await page.goto("/domains/domain-example.com");
    await page.getByLabel("Find a hostname").fill("host-11");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await page.getByLabel("Find a hostname").fill("other");
    await expect(page.getByText("No hostname contains “other”.")).toBeVisible();
  });

  test("are refreshed on demand", async ({ page, api }) => {
    api.domains = [createDomain("example.com", 10, [createCertificate("example.com", 60)])];
    await page.goto("/domains/domain-example.com");
    await expect(page.getByText("10 days")).toBeVisible();
    await page.getByRole("button", { name: "Check now" }).click();
    await expect(page.getByText("Checking the domain and its certificates.")).toBeVisible();

    const [domain] = api.domains;
    Object.assign(domain, { expirationDate: daysFromNow(375), lastCheckedAt: daysFromNow(1) });
    domain.sslCertificates[0].lastCheckedAt = daysFromNow(1);
    await expect(page.getByText("375 days")).toBeVisible();
  });

  test("allow to delete the domain only after confirmation", async ({ page, api }) => {
    api.domains = [createDomain("example.com", 100)];
    await page.goto("/domains/domain-example.com");
    const dialog = page.getByRole("dialog", { name: "Delete example.com?" });

    await page.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(api.domains).toHaveLength(1);

    await page.getByRole("button", { name: "Delete" }).click();
    await dialog.getByRole("button", { name: "Delete domain" }).click();
    await expect(page).toHaveURL("/domains");
    await expect(page.getByText("No domains yet.")).toBeVisible();
  });

  test("explain that the domain does not exist", async ({ page }) => {
    await page.goto("/domains/other");
    await expect(page.getByRole("heading", { name: "Domain not found" })).toBeVisible();
  });
});
