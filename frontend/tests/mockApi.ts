import type { Page, Route } from "@playwright/test";
import type { AdminDomain, AdminQueue, AdminUser } from "../src/api/interfaces/admin.responses";
import type { DomainDetails, SslCertificate } from "../src/api/interfaces/domains.responses";
import type { SessionResponse, UserDetailsResponse } from "../src/api/interfaces/users.responses";
import type { Notification } from "../src/stores/notifications";

const DAY = 24 * 60 * 60 * 1000;
const API_URL = "http://api.test";
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

export const PASSWORD = "testPassword";
export const TOKEN = Buffer.from("user-1:session-1:secret").toString("base64");
/** Half of a day is added, so rounding does not depend on the duration of a test */
export const daysFromNow = (days: number) => new Date(Date.now() + (days + 0.5) * DAY).toISOString();

export const createCertificate = (hostname: string, days: number | null, lastError: string | null = null) =>
  ({
    id: `certificate-${hostname}`,
    hostname,
    expirationDate: days === null ? null : daysFromNow(days),
    lastCheckedAt: daysFromNow(-1),
    lastError,
    isManual: false,
    createdAt: daysFromNow(-10),
    updatedAt: daysFromNow(-1),
  }) satisfies SslCertificate;

export const createDomain = (name: string, days: number | null, sslCertificates: SslCertificate[] = []) =>
  ({
    id: `domain-${name}`,
    name,
    userId: "user-1",
    expirationDate: days === null ? null : daysFromNow(days),
    renewalDate: null,
    lastCheckedAt: daysFromNow(-1),
    verificationToken: `token-${name}`,
    isVerificationPending: false,
    createdAt: daysFromNow(-10),
    updatedAt: daysFromNow(-1),
    sslCertificates,
  }) satisfies DomainDetails;

interface MockedResponse {
  status?: number;
  body?: unknown;
}

const notFound: MockedResponse = { status: 404, body: { message: "Not found" } };

/** Stateful replacement of the backend. Tests can change its state directly, and check received requests. */
export class MockApi {
  user: UserDetailsResponse = {
    id: "user-1",
    email: "jan@example.com",
    firstName: null,
    lastName: null,
    role: "USER",
    isEmailVerified: true,
    emailNotifications: true,
  };
  domains: DomainDetails[] = [];
  notifications: Notification[] = [];
  sessions: SessionResponse[] = [{ sessionId: "session-1", createdAt: daysFromNow(-1) }];
  users: AdminUser[] = [];
  queue: AdminQueue = {
    counts: { active: 0, waiting: 0, delayed: 0, completed: 10, failed: 0 },
    workers: 1,
    failedJobs: [],
  };
  isSessionValid = true;
  isDomainVerificationRequired = false;
  /** Valid token from an email */
  emailToken = "email-token";
  /** Responses that replace default ones, e.g. { "POST /domains": { status: 400 } } */
  overrides: Record<string, MockedResponse> = {};
  /** Delays responses to these requests until the promise is resolved */
  delays: Record<string, Promise<void>> = {};
  requests: { name: string; body: unknown }[] = [];

  async install(page: Page) {
    // the same mechanism is used by .docker/docker-entrypoint.sh
    await page.route("**/env.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.__environment = ${JSON.stringify({ API_URL })};`,
      })
    );
    await page.route(`${API_URL}/socket.io/**`, (route) => route.abort());
    await page.route(`${API_URL}/api/**`, (route) => this.handle(route));
  }

  private async handle(route: Route) {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }

    const { pathname, searchParams } = new URL(request.url());
    const path = pathname.replace("/api", "");
    const name = `${request.method()} ${path}`;
    const body = request.postDataJSON();
    this.requests.push({ name, body });

    await this.delays[name];

    const isPublic = name.startsWith("POST /auth/") || name === "POST /users/register";
    const isAuthorized = isPublic || (this.isSessionValid && request.headers().authorization === `Bearer ${TOKEN}`);
    const { status = 200, body: responseBody = "" } = isAuthorized
      ? (this.overrides[name] ?? this.respond(name, path.split("/").slice(1), body, searchParams))
      : { status: 401, body: { message: "Invalid session token" } };

    return route.fulfill({ status, json: responseBody, headers: CORS_HEADERS });
  }

  private respond(name: string, path: string[], body: Record<string, string>, query: URLSearchParams): MockedResponse {
    const [resource, id] = path;

    switch (name) {
      case "POST /auth/login":
        return body.email === this.user.email && body.password === PASSWORD
          ? { status: 201, body: { accessToken: TOKEN } }
          : { status: 401, body: { message: "Invalid credentials" } };
      case "POST /auth/forgot-password":
      case "POST /users/me/verification-email":
        return { status: 201 };
      case "POST /auth/reset-password":
      case "POST /auth/verify-email":
        if (body.token !== this.emailToken) {
          return { status: 422, body: { message: "The link is invalid or expired" } };
        }
        this.user.isEmailVerified = true;
        return { status: 201 };
      case "POST /users/register":
        this.user.email = body.email;
        return { status: 201, body: { user: this.user, accessToken: TOKEN } };
      case "GET /users/me":
        return { body: this.user };
      case "PATCH /users/me":
        Object.assign(this.user, body);
        return { body: this.user };
      case "PATCH /users/me/password":
        if (body.currentPassword !== PASSWORD) return { status: 422, body: { message: "Invalid password" } };
        this.sessions = this.sessions.filter(({ sessionId }) => sessionId === "session-1");
        return {};
      case "DELETE /users/me":
        return body.password === PASSWORD ? {} : { status: 422, body: { message: "Invalid password" } };
      case "GET /sessions/all":
        return { body: this.sessions };
      case "GET /notifications":
        return { body: this.notifications };
      case "PATCH /notifications/read-all":
        this.notifications.forEach((notification) => (notification.status = "READ"));
        return { body: this.notifications };
      case "GET /domains":
        return { body: this.domains };
      case "POST /domains": {
        // expiration is not known until the domain is checked in the background
        const domain = {
          ...createDomain(body.name, null),
          lastCheckedAt: null,
          isVerificationPending: this.isDomainVerificationRequired,
          createdAt: new Date().toISOString(),
        };
        this.domains.push(domain);
        return { status: 201, body: domain };
      }
    }

    if (resource === "admin") return this.respondToAdmin(name, path, body, query);
    if (resource === "sessions") {
      this.sessions = this.sessions.filter(({ sessionId }) => sessionId !== id);
      return {};
    }
    if (resource === "notifications") {
      const notification = this.notifications.find((item) => item.id === id);
      if (notification) notification.status = "READ";
      return { body: notification };
    }
    if (resource === "certificates") {
      const certificate = this.domains.flatMap((domain) => domain.sslCertificates).find((item) => item.id === id);
      return certificate ? { body: certificate } : notFound;
    }
    if (resource === "domains") {
      const domain = this.domains.find((item) => item.id === id);
      if (!domain) return notFound;
      if (name.endsWith("/verify")) domain.isVerificationPending = false;
      if (name.endsWith("/certificates")) {
        const certificate = { ...createCertificate(body.hostname, null), isManual: true, lastCheckedAt: null };
        domain.sslCertificates.push(certificate);
        return { status: 201, body: certificate };
      }
      if (name.startsWith("DELETE")) this.domains = this.domains.filter((item) => item !== domain);
      return { body: domain };
    }
    return notFound;
  }

  private respondToAdmin(
    name: string,
    [, resource, id]: string[],
    body: Record<string, string>,
    query: URLSearchParams
  ): MockedResponse {
    if (this.user.role !== "ADMIN") return { status: 403, body: { message: "Admin role is required" } };

    const page = <T>(items: T[]) => {
      const limit = Number(query.get("limit"));
      const start = (Number(query.get("page")) - 1) * limit;
      return { body: { items: items.slice(start, start + limit), total: items.length } };
    };
    const search = query.get("search") ?? "";

    switch (`${name.split(" ")[0]} ${resource}`) {
      case "GET stats":
        return {
          body: {
            users: this.users.length,
            domains: this.domains.length,
            certificates: 12,
            expiringDomains: 1,
            expiringCertificates: 2,
            unreachableCertificates: 3,
          },
        };
      case "GET queue":
        return { body: this.queue };
      case "POST queue":
        this.queue.failedJobs = [];
        this.queue.counts.failed = 0;
        return { status: 201 };
      case "GET users":
        return page(this.users.filter(({ email }) => email.includes(search)));
      case "PATCH users":
        this.users.forEach((user) => user.id === id && Object.assign(user, body));
        return {};
      case "DELETE users":
        this.users = this.users.filter((user) => user.id !== id);
        return {};
      case "GET domains":
        return page(
          this.domains
            .filter((domain) => domain.name.includes(search))
            .map(({ sslCertificates, ...domain }): AdminDomain => ({
              ...domain,
              user: { id: "user-2", email: "owner@example.com" },
              certificates: sslCertificates.length,
            }))
        );
      case "DELETE domains":
        this.domains = this.domains.filter((domain) => domain.id !== id);
        return {};
      default:
        return {};
    }
  }
}
