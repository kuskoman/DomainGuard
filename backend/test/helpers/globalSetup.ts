import { execSync } from 'child_process';
import { setupE2eEnv } from './setupE2eEnv';

export default async () => {
  setupE2eEnv();
  execSync('yarn -s prisma migrate deploy', { stdio: 'pipe', env: process.env });
};
