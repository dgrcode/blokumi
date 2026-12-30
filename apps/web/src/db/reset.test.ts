import { is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertLocalDatabase } from './local-database';
import { RESET_TABLES, resetDb, type ResetClient } from './reset';
import * as schemas from './schemas';

describe('resetDb', () => {
  beforeEach(() => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deletes every table in the declared order', async () => {
    const deletedTables: unknown[] = [];
    const client: ResetClient = {
      delete: table => {
        deletedTables.push(table);
        return Promise.resolve();
      },
    };

    await resetDb(client);

    expect(deletedTables).toEqual(RESET_TABLES.map(entry => entry.table));
  });

  it('deletes every table of the schema', () => {
    const schemaTables = Object.values(schemas).filter(value =>
      is(value, PgTable)
    );

    expect(new Set(RESET_TABLES.map(entry => entry.table))).toEqual(
      new Set(schemaTables)
    );
  });

  it('deletes dependents before their referenced rows', () => {
    const position = (label: (typeof RESET_TABLES)[number]['label']) =>
      RESET_TABLES.findIndex(entry => entry.label === label);

    expect(position('sessions')).toBeLessThan(position('users'));
    expect(position('accounts')).toBeLessThan(position('users'));
  });
});

describe('assertLocalDatabase', () => {
  it('accepts a database on this machine', () => {
    for (const host of ['localhost', '127.0.0.1', '[::1]']) {
      expect(() =>
        assertLocalDatabase(`postgres://user:pass@${host}:5433/app`)
      ).not.toThrow();
    }
  });

  it('rejects a remote database', () => {
    expect(() =>
      assertLocalDatabase('postgres://user:pass@db.example.com:5432/app')
    ).toThrow(/db\.example\.com/);
  });
});
