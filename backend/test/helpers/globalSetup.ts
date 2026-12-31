import { execSync } from 'child_process';
import './setupE2eEnv';

export default async () => {
  execSync('yarn -s prisma migrate deploy', { stdio: 'pipe', env: process.env });
};
