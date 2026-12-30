import { useEffect, useState } from 'react';
import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import type { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import type { SQLiteDatabase } from 'expo-sqlite';

type MigrationState = { success: boolean; error: Error | null };
type SafeMigrationConfig = Parameters<typeof useMigrations>[1];
type SafeMigrationDatabase = Pick<
  SQLiteDatabase,
  'execSync' | 'getFirstSync' | 'runSync' | 'withTransactionSync'
>;
type ExpoDrizzleDatabase = ExpoSQLiteDatabase<any> & {
  $client: SQLiteDatabase;
};

const FOREIGN_KEYS_PRAGMA =
  /^\s*PRAGMA\s+foreign_keys\s*=\s*(ON|OFF)\s*;?\s*$/i;

export function runSafeMigrations(
  sql: SafeMigrationDatabase,
  config: SafeMigrationConfig
): void {
  sql.execSync(`CREATE TABLE IF NOT EXISTS __drizzle_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hash TEXT NOT NULL UNIQUE,
    created_at INTEGER
  )`);

  for (const entry of config.journal.entries) {
    const hash = entry.tag;
    const alreadyApplied = sql.getFirstSync<{ count: number }>(
      'SELECT count(*) as count FROM __drizzle_migrations WHERE hash = ?',
      [hash]
    );
    if (alreadyApplied && alreadyApplied.count > 0) continue;

    const migrationSql =
      config.migrations[`m${String(entry.idx).padStart(4, '0')}`];
    const statements = migrationSql
      .split('--> statement-breakpoint')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const foreignKeyPragmas = statements
      .map(statement =>
        statement.match(FOREIGN_KEYS_PRAGMA)?.[1]?.toUpperCase()
      )
      .filter((value): value is 'ON' | 'OFF' => Boolean(value));
    const transactionalStatements = statements.filter(
      statement => !FOREIGN_KEYS_PRAGMA.test(statement)
    );

    // SQLite ignores foreign_keys changes inside transactions, so run generated
    // PRAGMAs outside the atomic body and restore the migration's final setting.
    if (foreignKeyPragmas.includes('OFF')) {
      sql.execSync('PRAGMA foreign_keys=OFF');
    }
    try {
      sql.withTransactionSync(() => {
        for (const statement of transactionalStatements) {
          sql.execSync(statement);
        }

        sql.runSync(
          'INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)',
          [hash, entry.when]
        );
      });
    } finally {
      if (foreignKeyPragmas.at(-1) === 'ON') {
        sql.execSync('PRAGMA foreign_keys=ON');
      }
    }
  }
}

/** Applies the pending migrations when the app starts, each one in a transaction. */
export function useSafeMigrations(
  db: ExpoDrizzleDatabase,
  config: SafeMigrationConfig
): MigrationState {
  const [state, setState] = useState<MigrationState>({
    success: false,
    error: null,
  });

  useEffect(() => {
    try {
      runSafeMigrations(db.$client, config);
      setState({ success: true, error: null });
    } catch (err: unknown) {
      console.error('Migration failed:', err);
      setState({
        success: false,
        error: err instanceof Error ? err : new Error(String(err)),
      });
    }
    // Migrations run once per app launch; re-running on a new config or client
    // identity would replay them against a database that is already current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return state;
}
