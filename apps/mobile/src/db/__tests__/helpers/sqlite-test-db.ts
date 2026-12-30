/** Builds a real in-memory SQLite database from checked-in migrations. */
import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import * as schema from '@/db/schema';
import { applyMigrations, migrationTags } from './migrations';

let sqlJs: SqlJsStatic | undefined;

/** Loads the sql.js WebAssembly module once. `createSqliteTestDb` needs it. */
export async function loadSqlJs() {
  sqlJs ??= await initSqlJs();
}

export function createSqliteTestDb() {
  if (!sqlJs) throw new Error('sql.js is not loaded. Call loadSqlJs first.');
  const sqlite = new sqlJs.Database();
  // sql.js opens a database with foreign keys off.
  sqlite.exec('PRAGMA foreign_keys = ON');
  applyMigrations(sqlite, migrationTags());
  return { db: drizzle(sqlite, { schema }) };
}
