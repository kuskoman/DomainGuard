/**
 * Points the application at dedicated e2e databases, so tests never touch the development data.
 * Every Jest worker has its own Redis database, because queues cannot be shared between test files.
 */
export const setupE2eEnv = () => {
  process.env.NODE_ENV = 'test';
  process.env.AUTH_RATE_LIMIT = '1000';
  process.env.DOMAIN_VERIFICATION_REQUIRED = 'false';
  process.env.EMAIL_DIGEST_DELAY = '1';
  process.env.DATABASE_URL =
    process.env.E2E_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/domainguard_e2e';
  process.env.REDIS_URL = `${process.env.E2E_REDIS_URL || 'redis://localhost:6379'}/${process.env.JEST_WORKER_ID || 1}`;
};

setupE2eEnv();
