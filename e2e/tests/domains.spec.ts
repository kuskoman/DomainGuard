import { expect, setTxtRecord, test, uniqueDomain } from "../support/fixtures";

test("a new domain gets its expiration date and certificates without reloading", async ({ user }) => {
  const domain = uniqueDomain("expires-45d-");
  await user.submitDomain(`https://${domain.toUpperCase()}/some/path`);
  await expect(user.row(domain)).toContainText("Verify that you own it");

  await user.page.getByRole("link", { name: domain }).click();
  await user.verifyDomain();
  await expect(user.page.getByRole("main").getByText("45 days", { exact: true })).toBeVisible();
  await expect(user.row(domain)).toContainText(/(89|90) days/);
  await expect(user.row(`www.${domain}`)).toContainText(/(89|90) days/);
  await user.page.getByRole("button", { name: "Show 1 hostname without a certificate" }).click();
  await expect(user.row(`offline.${domain}`)).toContainText("Connection refused");
  await expect(user.page.getByRole("list", { name: "SSL certificates" }).getByRole("listitem")).toHaveCount(3);
});

test("certificate of the domain is checked even when crt.sh is down", async ({ user }) => {
  const domain = uniqueDomain("crtsh-down-");
  await user.openNewDomain(domain);
  await expect(user.row(domain)).toContainText(/(89|90) days/);
});

test("a domain without a known expiration date is still monitored", async ({ user }) => {
  const domain = uniqueDomain("no-expiration-");
  await user.addDomain(domain);
  await expect(user.row(domain)).toContainText("No expiration date found");
});

test("domains that expire first are at the top", async ({ user }) => {
  const [late, soon, unknown] = ["expires-300d-", "expires-20d-", "no-expiration-"].map(uniqueDomain);
  for (const domain of [late, unknown, soon]) {
    await user.addDomain(domain);
    await expect(user.row(domain)).toBeVisible();
  }
  await expect(user.row(unknown)).toContainText("No expiration date found");
  await expect(user.page.getByRole("list", { name: "Domains" }).getByRole("link")).toHaveText([soon, late, unknown]);
  await expect(user.page.getByText("1 domain needs attention")).toBeVisible();
});

test("the same domain cannot be added twice", async ({ user, createUser }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);

  await user.submitDomain(domain);
  await expect(user.page.getByLabel("Domain name")).toHaveAttribute("aria-invalid", "true");
});

test("a domain is not checked until the user proves that they own it", async ({ user, createUser }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);

  // the record of the owner is not enough for anyone else
  const otherUser = await createUser();
  await otherUser.submitDomain(domain);
  await otherUser.page.getByRole("link", { name: domain }).click();
  await otherUser.page.getByRole("button", { name: "Verify domain" }).click();
  await expect(otherUser.page.getByText("DNS record not found")).toBeVisible();

  await setTxtRecord(`_domainguard.${domain}`, "wrong");
  await otherUser.page.getByRole("button", { name: "Verify domain" }).click();
  await expect(otherUser.page.getByRole("button", { name: "Check now" })).toBeHidden();
  await otherUser.verifyDomain();
  await expect(otherUser.row(domain)).toContainText(/(89|90) days/);
});

test("expiration dates are read from RDAP and different formats of whois", async ({ user }) => {
  const rdapDomain = uniqueDomain().replace(".com", ".net");
  const polishDomain = uniqueDomain("polish-");
  await user.addDomain(rdapDomain);
  await expect(user.row(rdapDomain)).toContainText("120 days");
  await user.addDomain(polishDomain);
  await expect(user.row(polishDomain)).toContainText("60 days");
});

test("expiration date is found even if the known whois server does not exist anymore", async ({ user }) => {
  const domain = uniqueDomain("expires-70d-").replace(".com", ".in");
  await user.addDomain(domain);
  await expect(user.row(domain)).toContainText("70 days");
});

test("a subdomain can be added manually", async ({ user }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);
  await user.page.getByLabel("Add a subdomain").fill("api");
  await user.page.getByRole("button", { name: "Add subdomain" }).click();
  await expect(user.row(`api.${domain}`)).toContainText(/(89|90) days/);

  const statistics = user.page.getByRole("region", { name: "3 subdomains" });
  await expect(statistics.getByRole("definition")).toHaveText(["2", "0", "0", "1"]);

  await user.page.getByRole("link", { name: "All domains" }).click();
  await expect(user.row(domain)).toContainText(/3 valid\s*1 without a certificate/);
});

test("the worker does not connect to the internal network", async ({ user }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);
  await user.page.getByLabel("Add a subdomain").fill("internal");
  await user.page.getByRole("button", { name: "Add subdomain" }).click();
  await expect(user.row(`internal.${domain}`)).toContainText("Hostname does not have a public address");
});

test("domains and certificates of other users are not available", async ({ user, createUser }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);
  const domainUrl = user.page.url();
  await user.page.getByRole("link", { name: `www.${domain}` }).click();
  await expect(user.page.getByRole("heading", { name: `www.${domain}` })).toBeVisible();
  const certificateUrl = user.page.url();

  const { page } = await createUser();
  await page.goto(domainUrl);
  await expect(page.getByRole("heading", { name: "Domain not found" })).toBeVisible();
  await page.goto(certificateUrl);
  await expect(page.getByRole("heading", { name: "Certificate not found" })).toBeVisible();
  await page.goto("/domains");
  await expect(page.getByText("No domains yet.")).toBeVisible();
});

test("a certificate can be checked on demand", async ({ user }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);
  await user.page.getByRole("button", { name: "Show 1 hostname without a certificate" }).click();
  await user.page.getByRole("link", { name: `offline.${domain}` }).click();
  await expect(user.page.getByText("The last check failed: Connection refused.")).toBeVisible();
  const refreshed = user.page.waitForResponse(/certificates\/.*\/refresh/);
  await user.page.getByRole("button", { name: "Check now" }).click();
  expect((await refreshed).status()).toBe(201);
  await expect(user.page.getByText("just now")).toBeVisible();
});

test("a deleted domain does not come back", async ({ user }) => {
  const domain = uniqueDomain();
  await user.openNewDomain(domain);
  await user.page.getByRole("button", { name: "Delete" }).click();
  await user.page.getByRole("dialog").getByRole("button", { name: "Delete domain" }).click();
  await expect(user.page.getByText("No domains yet.")).toBeVisible();
  await user.page.reload();
  await expect(user.page.getByText("No domains yet.")).toBeVisible();
});
