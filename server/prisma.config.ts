import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
    // Only `prisma migrate dev` uses this. Needed when Prisma can't create a temporary
    // database itself, e.g. with `prisma dev` (use the shadow URL it reports).
    shadowDatabaseUrl: process.env['SHADOW_DATABASE_URL'],
  },
});
