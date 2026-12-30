import 'dotenv/config';
import { assertLocalDatabase } from '@/db/local-database';
import env from '@/env';
import seed from '../seeds/index';

async function main() {
  assertLocalDatabase(env.DATABASE_URL);
  await seed();
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
