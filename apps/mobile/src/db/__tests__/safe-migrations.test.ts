import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { runSafeMigrations } from '../use-safe-migrations';

/**
 * Stands in for expo-sqlite's synchronous API. `interruptAfter` throws once a
 * statement matches, to simulate the app being killed mid-migration.
 */
function migrationDatabase(
  sqlite: DatabaseSync,
  interruptAfter?: RegExp
): Parameters<typeof runSafeMigrations>[0] {
  return {
    execSync(source: string) {
      sqlite.exec(source);
      if (interruptAfter?.test(source)) {
        throw new Error(`injected interruption after: ${source}`);
      }
    },
    getFirstSync(source: string, params?: SQLInputValue[]) {
      return sqlite.prepare(source).get(...(params ?? []));
    },
    runSync(source: string, params?: SQLInputValue[]) {
      return sqlite.prepare(source).run(...(params ?? [])) as never;
    },
    withTransactionSync(task: () => void) {
      sqlite.exec('BEGIN');
      try {
        task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  } as unknown as Parameters<typeof runSafeMigrations>[0];
}

function configFor(sql: string): Parameters<typeof runSafeMigrations>[1] {
  return {
    journal: {
      entries: [
        {
          idx: 0,
          when: 1_700_000_000_000,
          tag: 'test_migration',
          breakpoints: true,
        },
      ],
    },
    migrations: { m0000: sql },
  } as unknown as Parameters<typeof runSafeMigrations>[1];
}

const appliedCount = (sqlite: DatabaseSync) =>
  (
    sqlite
      .prepare('SELECT count(*) AS count FROM __drizzle_migrations')
      .get() as { count: number }
  ).count;

const tableExists = (sqlite: DatabaseSync, name: string) =>
  Boolean(
    sqlite
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(name)
  );

describe('runSafeMigrations', () => {
  it('records a migration once and skips it on a second run', () => {
    const sqlite = new DatabaseSync(':memory:');
    const config = configFor('CREATE TABLE widgets (id text PRIMARY KEY);');

    runSafeMigrations(migrationDatabase(sqlite), config);
    expect(appliedCount(sqlite)).toBe(1);

    // Would throw "table widgets already exists" if the migration re-ran.
    runSafeMigrations(migrationDatabase(sqlite), config);
    expect(appliedCount(sqlite)).toBe(1);
  });

  it('rolls back and records nothing when a statement fails midway', () => {
    const sqlite = new DatabaseSync(':memory:');
    const config = configFor(
      'CREATE TABLE widgets (id text PRIMARY KEY);\n' +
        '--> statement-breakpoint\n' +
        'CREATE TABLE gadgets (id text PRIMARY KEY);'
    );

    expect(() =>
      runSafeMigrations(
        migrationDatabase(sqlite, /CREATE TABLE gadgets/i),
        config
      )
    ).toThrow('injected interruption');

    expect(tableExists(sqlite, 'widgets')).toBe(false);
    expect(tableExists(sqlite, 'gadgets')).toBe(false);
    expect(appliedCount(sqlite)).toBe(0);
  });

  it('runs foreign_keys pragmas outside the transaction and restores the final setting', () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec('PRAGMA foreign_keys=ON');

    runSafeMigrations(
      migrationDatabase(sqlite),
      configFor(
        'PRAGMA foreign_keys=OFF;\n' +
          '--> statement-breakpoint\n' +
          'CREATE TABLE widgets (id text PRIMARY KEY);\n' +
          '--> statement-breakpoint\n' +
          'PRAGMA foreign_keys=ON;'
      )
    );

    expect(tableExists(sqlite, 'widgets')).toBe(true);
    expect(sqlite.prepare('PRAGMA foreign_keys').get()).toEqual({
      foreign_keys: 1,
    });
  });
});
