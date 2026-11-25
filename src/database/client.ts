import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import { createRepositories, type Repositories } from './repositories';
import * as schema from './schema';
import type { AppDatabase } from './types';

/**
 * Single database for the app. WAL keeps reads fast while writing; foreign keys are
 * enforced so deleting a meal removes its entries and deleting a food detaches the
 * diary snapshots instead of breaking them.
 */
export const sqlite = openDatabaseSync('cal.db');
sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;');

export const db = drizzle(sqlite, { schema }) as unknown as AppDatabase & ReturnType<typeof drizzle<typeof schema>>;

export const repos: Repositories = createRepositories(db);
