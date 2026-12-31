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
  test("hide hostnames without a certificate until they are requested", async ({ page, api }) => {
    api.domains = [
      createDomain("example.com", 100, [
        createCertificate("example.com", 60),
        createCertificate("internal.example.com", null, "Hostname not found"),
        createCertificate("old.example.com", null, "Connection refused"),
        createCertificate("shop.example.com", 2),
        // the last check failed, but the date is known
        createCertificate("temporary.example.com", 80, "Connection timed out"),
        { ...createCertificate("new.example.com", null), lastCheckedAt: null },
      ]),
    ];
    await page.goto("/domains");
    await page.getByRole("link", { name: "example.com" }).click();

    const rows = page.getByRole("list", { name: "SSL certificates" }).getByRole("listitem");
    const visible = [/shop\..*2 days/, /example\.com.*60 days/, /temporary\..*80 days/, /new\./];
    await expect(rows).toHaveText(visible);

    await page.getByRole("button", { name: "Show 2 hostnames without a certificate" }).click();
    await expect(rows).toHaveCount(6);
    await expect(rows.filter({ hasText: "internal.example.com" })).toContainText("Hostname not found");
    await page.getByRole("button", { name: "Hide 2 hostnames without a certificate" }).click();
    await expect(rows).toHaveText(visible);

    await page.getByRole("link", { name: "shop.example.com" }).click();
    await expect(page.getByRole("heading", { name: "shop.example.com" })).toBeVisible();
  });

  test("explain that no hostname has a certificate", async ({ page, api }) => {
    api.domains = [createDomain("example.com", 100, [createCertificate("example.com", null, "Hostname not found")])];
    await page.goto("/domains/domain-example.com");
    await expect(page.getByText("None of the hostnames responded with a certificate.")).toBeVisible();
    await page.getByRole("button", { name: "Show 1 hostname without a certificate" }).click();
    await expect(page.getByRole("listitem")).toContainText("Hostname not found");
  });

  test("explain that certificates are not being checked", async ({ page, api }) => {
    await page.clock.install();
    api.domains = [{ ...createDomain("example.com", 100), createdAt: new Date().toISOString() }];
    await page.goto("/domains/domain-example.com");
    await expect(page.getByText("Looking for certificates…")).toBeVisible();

    for (let attempt = 0; attempt < 16; attempt++) {
      await page.clock.runFor(2000);
      await page.waitForTimeout(50);
    }
    await expect(page.getByText("the checking service is busy or not running")).toBeVisible();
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
