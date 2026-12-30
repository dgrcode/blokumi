import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from '../schema';

/** The local database, on any synchronous drizzle SQLite driver. */
export type NutritionDatabase = BaseSQLiteDatabase<
  'sync',
  unknown,
  typeof schema
>;
