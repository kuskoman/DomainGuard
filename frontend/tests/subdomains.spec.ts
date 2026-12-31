import { expect, test } from "./fixtures";
import { createCertificate, createDomain, daysFromNow } from "./mockApi";

test.use({ isLoggedIn: true });

const PAGE = "/domains/domain-example.com";

test.describe("statistics", () => {
  test("count subdomains in every state, without the domain itself", async ({ page, api }) => {
    api.domains = [
      createDomain("example.com", 100, [
        createCertificate("example.com", 90),
        createCertificate("a.example.com", 90),
        createCertificate("b.example.com", 80),
        createCertificate("c.example.com", 5),
        createCertificate("d.example.com", -1),
        createCertificate("e.example.com", null, "Hostname not found"),
      ]),
    ];
    await page.goto(PAGE);

    const statistics = page.getByRole("region", { name: "5 subdomains" });
    await expect(statistics.getByRole("term")).toHaveText([
      "Valid",
      "Expiring within 30 days",
      "Expired",
      "Without a certificate",
    ]);
    await expect(statistics.getByRole("definition")).toHaveText(["2", "1", "1", "1"]);
  });

  test("are hidden when there are no subdomains", async ({ page, api }) => {
    api.domains = [createDomain("example.com", 100, [createCertificate("example.com", 90)])];
    await page.goto(PAGE);
    await expect(page.getByRole("link", { name: "example.com" })).toBeVisible();
    await expect(page.getByText("Without a certificate")).toBeHidden();
  });
});

test("statistics of all certificates are displayed on the list of domains", async ({ page, api }) => {
  api.domains = [
    createDomain("example.com", 100, [
      createCertificate("example.com", 90),
      createCertificate("a.example.com", 80),
      createCertificate("b.example.com", 5),
      createCertificate("c.example.com", null, "Hostname not found"),
    ]),
    createDomain("empty.com", 200),
  ];
  await page.goto("/domains");

  const rows = page.getByRole("list", { name: "Domains" }).getByRole("listitem");
  await expect(rows.first()).toContainText(
    /Certificates:\s*2 valid\s*1 expiring within 30 days\s*1 without a certificate/
  );
  await expect(rows.last()).not.toContainText("Certificates");
});

test.describe("adding", () => {
  test.beforeEach(async ({ page, api }) => {
    api.domains = [createDomain("example.com", 100, [createCertificate("example.com", 90)])];
    await page.goto(PAGE);
  });

  test("shows the result of the check when it is ready", async ({ page, api }) => {
    await page.getByLabel("Add a subdomain").fill("api");
    await page.getByRole("button", { name: "Add subdomain" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "api.example.com" });
    await expect(row).toBeVisible();
    await expect(page.getByLabel("Add a subdomain")).toBeEmpty();

    Object.assign(api.domains[0].sslCertificates[1], {
      expirationDate: daysFromNow(40),
      lastCheckedAt: daysFromNow(0),
    });
    await expect(row).toContainText("40 days");
  });

  test("does not hide a subdomain that does not respond", async ({ page, api }) => {
    await page.getByLabel("Add a subdomain").fill("api.example.com");
    await page.getByRole("button", { name: "Add subdomain" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "api.example.com" });
    await expect(row).toBeVisible();
    Object.assign(api.domains[0].sslCertificates[1], {
      lastError: "Hostname not found",
      lastCheckedAt: daysFromNow(0),
    });
    await expect(row).toContainText("Hostname not found");
  });

  test("validates the name", async ({ page, api }) => {
    await page.getByRole("button", { name: "Add subdomain" }).click();
    await expect(page.getByText("Fill in this field.")).toBeVisible();
    await page.getByLabel("Add a subdomain").fill("not valid");
    await page.getByRole("button", { name: "Add subdomain" }).click();
    await expect(page.getByText("Enter a valid domain name")).toBeVisible();
    expect(api.domains[0].sslCertificates).toHaveLength(1);
  });
});

test.describe("verification of ownership", () => {
  test("is required before the first check", async ({ page, api }) => {
    api.isDomainVerificationRequired = true;
    await page.goto("/domains");
    await page.getByLabel("Domain name").fill("example.com");
    await page.getByRole("button", { name: "Add domain" }).click();
    await expect(page.getByRole("listitem")).toContainText("Verify that you own it");

    await page.getByRole("link", { name: "example.com" }).click();
    await expect(page.getByRole("definition")).toHaveText(["TXT", "_domainguard.example.com", "token-example.com"]);
    await expect(page.getByRole("button", { name: "Check now" })).toBeHidden();
    await page.getByRole("button", { name: "Verify domain" }).click();
    await expect(page.getByText("example.com is verified.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Check now" })).toBeVisible();
  });

  test("explains that the record was not found", async ({ page, api }) => {
    api.domains = [{ ...createDomain("example.com", null), isVerificationPending: true }];
    api.overrides["POST /domains/domain-example.com/verify"] = {
      status: 422,
      body: { message: "DNS record not found" },
    };
    await page.goto(PAGE);
    await page.getByRole("button", { name: "Verify domain" }).click();
    await expect(page.getByText("DNS record not found")).toBeVisible();
  });
});
