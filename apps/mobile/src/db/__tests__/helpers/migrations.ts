import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migrationsDir = join(__dirname, '..', '..', 'migrations');

/** The tags of the checked-in migrations, in the order that they run. */
export function migrationTags(): string[] {
  const journal: { entries: { tag: string }[] } = JSON.parse(
    readFileSync(join(migrationsDir, 'meta', '_journal.json'), 'utf8')
  );
  return journal.entries.map(entry => entry.tag);
}

/** A SQLite connection that runs a SQL text, for example `node:sqlite` or sql.js. */
type SqlExecutor = { exec(sql: string): unknown };

/** Runs the migrations with these tags on `sqlite`, statement by statement. */
export function applyMigrations(sqlite: SqlExecutor, tags: string[]) {
  for (const tag of tags) {
    const sql = readFileSync(join(migrationsDir, `${tag}.sql`), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim()) sqlite.exec(statement.trim());
    }
  }
}
