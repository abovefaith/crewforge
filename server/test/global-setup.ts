import { execSync } from 'node:child_process';

/** Brings the test database up to date with the migrations before any test runs. */
export default function setup(): void {
  const url = process.env['TEST_DATABASE_URL'];
  if (!url) {
    console.warn('TEST_DATABASE_URL is not set; skipping the API e2e tests.');
    return;
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}
