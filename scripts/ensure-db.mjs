// Creates db.json (json-server's working copy) from the committed seed data.
// Pass --reset to overwrite an existing db.json with fresh sample data.
import { copyFileSync, existsSync } from 'node:fs';

const seed = new URL('../src/app/core/data/seed.json', import.meta.url);
const db = new URL('../db.json', import.meta.url);
const reset = process.argv.includes('--reset');

if (reset || !existsSync(db)) {
  copyFileSync(seed, db);
  console.log(reset ? 'db.json reset to seed data.' : 'Created db.json from seed data.');
}
