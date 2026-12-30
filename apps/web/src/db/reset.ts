import { db } from '@/db';
import {
  accounts,
  parseLogs,
  sessions,
  users,
  verifications,
} from '@/db/schemas';

/**
 * Application data in foreign-key-safe deletion order. Add new tables above
 * the rows they reference.
 */
export const RESET_TABLES = [
  { label: 'parse_logs', table: parseLogs },
  { label: 'sessions', table: sessions },
  { label: 'accounts', table: accounts },
  { label: 'users', table: users },
  { label: 'verifications', table: verifications },
] as const;

type ResetTable = (typeof RESET_TABLES)[number]['table'];

export type ResetClient = {
  delete: (table: ResetTable) => PromiseLike<unknown>;
};

const defaultClient: ResetClient = {
  delete: table => db.delete(table),
};

export async function resetDb(client: ResetClient = defaultClient) {
  process.stdout.write('resetting database\n');

  for (const { label, table } of RESET_TABLES) {
    process.stdout.write(`\tdeleting ${label}\n`);
    await client.delete(table);
    process.stdout.write(`\x1b[F\r\tdeleting ${label} ✔︎\n`);
  }

  process.stdout.write('database reset ✔︎\n\n');
}
