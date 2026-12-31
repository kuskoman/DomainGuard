export const API_PORT = 3200;
export const FRONTEND_PORT = 4200;
export const WHOIS_PORT = 4343;
export const HTTPS_PORT = 4443;

export const API_URL = `http://localhost:${API_PORT}`;
export const FRONTEND_URL = `http://localhost:${FRONTEND_PORT}`;

const POSTGRES_URL = process.env.E2E_POSTGRES_URL || "postgresql://postgres:postgres@localhost:5432";
const REDIS_URL = process.env.E2E_REDIS_URL || "redis://localhost:6379";

/** Environment of the API and the worker. Databases are separate from the ones used for development. */
export const backendEnv = {
  NODE_ENV: "production",
  PORT: String(API_PORT),
  DATABASE_URL: `${POSTGRES_URL}/domainguard_e2e_browser`,
  REDIS_URL: `${REDIS_URL}/15`,
  // all tests share one IP address, the limit itself is tested in the backend
  AUTH_RATE_LIMIT: "1000",
  FAKE_WHOIS_PORT: String(WHOIS_PORT),
  FAKE_HTTPS_PORT: String(HTTPS_PORT),
  // requests to the fake internet must not go through a proxy
  HTTP_PROXY: "",
  HTTPS_PROXY: "",
  http_proxy: "",
  https_proxy: "",
};
