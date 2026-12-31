import { execSync } from 'child_process';
import { setupE2eEnv } from './setupE2eEnv';
import { createTestApp } from './createTestApp';

/** Backend used by the frontend Playwright tests, see frontend/playwright.config.ts */
const bootstrap = async () => {
  setupE2eEnv();
  execSync('yarn -s prisma migrate deploy', { stdio: 'inherit', env: process.env });

  const app = await createTestApp();
  await app.listen(+(process.env.PORT || 3100));
};

bootstrap();
