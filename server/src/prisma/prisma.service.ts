import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * The Postgres schema a database URL selects with `?schema=` (as Prisma Migrate reads it),
 * or `public`. Validated, so it is safe to quote into raw SQL.
 */
export function databaseSchema(databaseUrl: string): string {
  const schema = new URL(databaseUrl).searchParams.get('schema') ?? 'public';
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) {
    throw new Error(`Invalid schema name in database URL: "${schema}"`);
  }
  return schema;
}

/**
 * Builds the Postgres driver adapter for the URL's schema.
 *
 * The adapter's `schema` option only qualifies Prisma's generated queries. Raw SQL is not
 * rewritten, so raw statements must name the schema themselves (see `databaseSchema`).
 */
export function createAdapter(databaseUrl: string): PrismaPg {
  const schema = databaseSchema(databaseUrl);
  const url = new URL(databaseUrl);
  url.searchParams.delete('schema');
  return new PrismaPg({ connectionString: url.toString() }, { schema });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const databaseUrl = process.env['DATABASE_URL'];
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is not set. Copy server/.env.example to server/.env.');
    }
    super({ adapter: createAdapter(databaseUrl) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
