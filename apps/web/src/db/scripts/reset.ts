import 'dotenv/config';
import { assertLocalDatabase } from '@/db/local-database';
import { resetDb } from '@/db/reset';
import env from '@/env';
import seed from '../seeds/index';

async function main() {
  assertLocalDatabase(env.DATABASE_URL);
  await resetDb();
  if (!process.argv.includes('--empty')) {
    await seed();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
