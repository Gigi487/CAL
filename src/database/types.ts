import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';

/**
 * Any synchronous SQLite driver drizzle supports: expo-sqlite in the app, sql.js in
 * the integration tests. Repositories only depend on this type.
 */
export type AppDatabase = BaseSQLiteDatabase<'sync', any, typeof schema>;

export type TableName =
  | 'foods'
  | 'favorites'
  | 'usage'
  | 'meals'
  | 'entries'
  | 'summaries'
  | 'goals'
  | 'settings'
  | 'water'
  | 'weight'
  | 'recipes'
  | 'templates'
  | 'assistant'
  | 'images';
