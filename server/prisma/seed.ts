/**
 * Loads the sample data from the Angular app (src/app/core/data/seed.json), keeping its ids,
 * so the API, json-server and the in-browser demo all start from the same data.
 *
 *   tsx prisma/seed.ts             replace all data with the sample data
 *   tsx prisma/seed.ts --if-empty  only seed a database that has no skills yet
 */
import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createAdapter, databaseSchema } from '../src/prisma/prisma.service.js';
import { loadSeed } from './load-seed.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set. Copy server/.env.example to server/.env.');
}
const prisma = new PrismaClient({ adapter: createAdapter(databaseUrl) });

try {
  if (process.argv.includes('--if-empty') && (await prisma.skill.count()) > 0) {
    console.log('Database already has data; skipping seed.');
  } else {
    const seed = await loadSeed(prisma, databaseSchema(databaseUrl));
    console.log(
      `Seeded ${seed.skills.length} skills, ${seed.people.length} people, ${seed.projects.length} projects.`,
    );
  }
} finally {
  await prisma.$disconnect();
}
