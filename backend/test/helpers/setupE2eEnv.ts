/** Points the application at dedicated e2e databases, so tests never touch the development data. */
export const setupE2eEnv = () => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    process.env.E2E_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/domainguard_e2e';
  process.env.REDIS_URL = process.env.E2E_REDIS_URL || 'redis://localhost:6379/1';
};
