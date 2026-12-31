import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { test as base, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { API_URL, backendEnv, CONTROL_URL } from "./config";

export const PASSWORD = "testPassword";

const uniqueId = () => randomUUID().slice(0, 13);
export const uniqueEmail = () => `${uniqueId()}@example.com`;
/** Prefixes that change behaviour of a domain are described in fakeInternet.mjs */
export const uniqueDomain = (prefix = "") => `${prefix}${uniqueId()}.com`;

interface Email {
  subject: string;
  text: string;
}

/** Waits until an email with the given subject is received */
export const waitForEmail = async (address: string, subject: string): Promise<Email> => {
  let email: Email | undefined;
  await expect(async () => {
    const response = await fetch(`${CONTROL_URL}/emails?to=${encodeURIComponent(address)}`);
    email = ((await response.json()) as Email[]).findLast((item) => item.subject.includes(subject));
    expect(email, `email "${subject}"`).toBeDefined();
  }).toPass({ timeout: 10_000 });
  return email!;
};

export const getLink = ({ text }: Email) => text.match(/https?:\/\/\S+#token=\S+/)![0];

/** Adds a record to DNS, as the owner of a domain would do */
export const setTxtRecord = async (name: string, value: string) => {
  await fetch(`${CONTROL_URL}/txt/${name}?value=${encodeURIComponent(value)}`, { method: "PUT" });
};

/** A user with an open browser. Everything is done through the interface, except fast registration. */
export class Actor {
  constructor(
    readonly page: Page,
    readonly email: string,
    private readonly browser: Browser
  ) {}

  async logIn(password = PASSWORD, email = this.email) {
    await this.page.goto("/user/login");
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  }

  async logOut() {
    await this.page.getByRole("banner").getByRole("button", { name: "Log out" }).click();
    await expect(this.page).toHaveURL("/user/login");
  }

  /** The same user logged in on another device */
  async openAnotherDevice(): Promise<Actor> {
    const context = await this.browser.newContext();
    const actor = new Actor(await context.newPage(), this.email, this.browser);
    await actor.logIn();
    await expect(actor.page).toHaveURL("/domains");
    return actor;
  }

  /** Only sends the form, the domain is not verified */
  async submitDomain(name: string) {
    await this.page.goto("/domains");
    await this.page.getByLabel("Domain name").fill(name);
    await this.page.getByRole("button", { name: "Add domain" }).click();
  }

  /** Adds a domain, and verifies that it belongs to the user */
  async addDomain(name: string) {
    await this.submitDomain(name);
    await this.page.getByRole("link", { name, exact: true }).click();
    await this.verifyDomain();
    await this.page.getByRole("link", { name: "All domains" }).click();
  }

  /** Must be called on the page of a domain */
  async verifyDomain() {
    const values = this.page.getByRole("region", { name: "Verify that you own this domain" }).getByRole("definition");
    await expect(values).toHaveCount(3);
    const [, name, value] = await values.allTextContents();
    await setTxtRecord(name, value);
    await this.page.getByRole("button", { name: "Verify domain" }).click();
    await expect(this.page.getByRole("button", { name: "Check now" })).toBeVisible();
  }

  row(name: string): Locator {
    return this.page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ has: this.page.getByText(name, { exact: true }) });
  }

  /** Adds a domain and opens its page */
  async openNewDomain(name: string) {
    await this.submitDomain(name);
    await this.page.getByRole("link", { name, exact: true }).click();
    await this.verifyDomain();
    await expect(this.page.getByRole("heading", { name, level: 1 })).toBeVisible();
  }
}

interface Fixtures {
  /** Creates a new user in a separate browser context */
  createUser: () => Promise<Actor>;
  user: Actor;
  admin: Actor;
}

export const test = base.extend<Fixtures>({
  createUser: async ({ browser, request }, use) => {
    const actors: Actor[] = [];

    await use(async () => {
      const email = uniqueEmail();
      const response = await request.post(`${API_URL}/api/users/register`, { data: { email, password: PASSWORD } });
      expect(response.status()).toBe(201);
      const { accessToken } = await response.json();

      const context = await browser.newContext();
      const actor = new Actor(await context.newPage(), email, browser);
      await actor.page.goto("/");
      await actor.page.evaluate((token) => localStorage.setItem("accessToken", token), accessToken);
      actors.push(actor);
      return actor;
    });

    await Promise.all(actors.map(({ page }) => page.context().close()));
  },
  user: async ({ createUser }, use) => use(await createUser()),
  admin: async ({ createUser }, use) => {
    const admin = await createUser();
    await promisify(execFile)(process.execPath, ["dist/grantAdmin.js", admin.email], {
      cwd: fileURLToPath(new URL("../../backend", import.meta.url)),
      env: { ...process.env, ...backendEnv },
    });
    await use(admin);
  },
});

export { expect };
