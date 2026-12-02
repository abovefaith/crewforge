import { execSync } from 'node:child_process';
import pg from 'pg';

/**
 * `prisma migrate deploy` sets the session's search_path to the test schema. Prisma's local
 * `prisma dev` server shares ONE session across all connections, so that setting would leak
 * into your dev API and dev migrations (they would silently see the test schema). Resetting
 * it is harmless on a regular PostgreSQL server, where each connection has its own session.
 */
async function resetSearchPath(databaseUrl: string): Promise<void> {
  const url = new URL(databaseUrl);
  url.searchParams.delete('schema');
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    await client.query('RESET search_path');
  } finally {
    await client.end();
  }
}

/** Brings the test database up to date with the migrations before any test runs. */
export default async function setup(): Promise<(() => Promise<void>) | void> {
  const url = process.env['TEST_DATABASE_URL'];
  if (!url) {
    console.warn('TEST_DATABASE_URL is not set; skipping the API e2e tests.');
    return;
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
  await resetSearchPath(url);

  return () => resetSearchPath(url);
}
