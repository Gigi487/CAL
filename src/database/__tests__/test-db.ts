import fs from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import * as schema from '../schema';
import { createRepositories } from '../repositories';
import type { AppDatabase } from '../types';

/**
 * Real SQLite (sql.js / WebAssembly) running the same migrations the app ships,
 * so repository tests exercise foreign keys, indexes and SQL exactly as on device.
 */
export async function createTestDatabase() {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  sqlite.run('PRAGMA foreign_keys = ON;');
  const migrationsDir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const statements = fs
      .readFileSync(path.join(migrationsDir, file), 'utf8')
      .split('--> statement-breakpoint')
      .map((st) => st.trim())
      .filter(Boolean);
    for (const st of statements) sqlite.run(st);
  }
  const db = drizzle(sqlite, { schema }) as unknown as AppDatabase;
  return { db, sqlite, repos: createRepositories(db) };
}
