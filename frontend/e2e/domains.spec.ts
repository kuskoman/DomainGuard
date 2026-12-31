import { createDomain, expect, test, uniqueDomain } from "./fixtures";

// every test in this file starts with an active session
test.beforeEach(({ loggedUser }) => {
  expect(loggedUser.accessToken).toBeTruthy();
});

test("shows an empty list of domains", async ({ page }) => {
  await page.goto("/domains");
  await expect(page.getByText("No domains found.")).toBeVisible();
});

test("adds a domain and displays its details", async ({ page }) => {
  const name = uniqueDomain();
  await page.goto("/domains/add");
  // protocol and path should be removed by the form
  await page.getByLabel("Domain Name").fill(`https://${name}/path`);
  await page.getByLabel("Domain Name").blur();
  await expect(page.getByLabel("Domain Name")).toHaveValue(name);
  await page.getByRole("button", { name: "Add Domain" }).click();

  await expect(page).toHaveURL(/\/domains\/[0-9a-f-]{36}$/);
  await expect(page.getByText(`Domain ${name} added successfully.`)).toBeVisible();

  // data is fetched in the background, so the page has to be reloaded until it is available
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole("link", { name: `www.${name}` }).first()).toBeVisible({ timeout: 1000 });
    await expect(page.getByText(/Expiration Date: .*from now/)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
});

test("does not allow to add an invalid domain", async ({ page }) => {
  await page.goto("/domains/add");
  await page.getByLabel("Domain Name").fill("not a domain");
  await expect(page.getByText("Enter a valid domain name.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Domain" })).toBeDisabled();
});

test("opens domain details from the list and refreshes them", async ({ page, request, loggedUser }) => {
  const { id, name } = await createDomain(request, loggedUser);
  await createDomain(request, loggedUser);
  await page.goto("/domains");

  await page.getByRole("row", { name }).getByRole("button").first().click();
  await expect(page).toHaveURL(`/domains/${id}`);
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Refresh Domain" }).click();
  await expect(page.getByText("Domain refresh queued.")).toBeVisible();
});

test("opens certificate details and refreshes them", async ({ page, request, loggedUser }) => {
  const { id, name } = await createDomain(request, loggedUser);
  const certificate = page.getByRole("link", { name: `www.${name}` }).first();
  await expect(async () => {
    await page.goto(`/domains/${id}`);
    await expect(certificate).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await certificate.click();
  await expect(page).toHaveURL(/\/certificates\//);
  await expect(page.getByText(`Hostname: www.${name}`)).toBeVisible();

  await page.getByRole("button", { name: "Refresh Certificate" }).click();
  await expect(page.getByText("Certificate refresh queued.")).toBeVisible();
});

test("deletes a domain", async ({ page, request, loggedUser }) => {
  test.fail(true, "BUG: DELETE /api/domains/:id does not exist in the backend");
  const { name } = await createDomain(request, loggedUser);
  await page.goto("/domains");
  await page.getByRole("row", { name }).getByRole("button").last().click();
  await expect(page.getByText("Domain deleted successfully.")).toBeVisible();
});

test("displays domains that have renewal dates", async ({ page }) => {
  test.fail(true, "BUG: sortDomains calls getTime() on strings. Hidden until backend starts saving renewalDate");
  const domain = (name: string, renewalDate: string) => ({ id: name, name, renewalDate, sslCertificates: [] });
  await page.route("**/api/domains", (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: [domain("later.com", "2030-01-01T00:00:00.000Z"), domain("sooner.com", "2029-01-01T00:00:00.000Z")],
    })
  );
  await page.goto("/domains");
  await expect(page.getByRole("row", { name: "sooner.com" })).toBeVisible();
});
