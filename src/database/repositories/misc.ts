import { asc, desc, eq, lt, sql } from 'drizzle-orm';
import { newId } from '@/utils/id';
import { emitChange } from '../events';
import * as s from '../schema';
import type { AppDatabase } from '../types';

export function createCacheRepository(db: AppDatabase) {
  return {
    get<T>(key: string): T | null {
      const row = db.select().from(s.externalCache).where(eq(s.externalCache.key, key)).get();
      if (!row || row.expiresAt < Date.now()) return null;
      try {
        return JSON.parse(row.payload) as T;
      } catch {
        return null;
      }
    },

    /** Stale entries are still useful offline: returns them with their age. */
    getStale<T>(key: string): { value: T; fetchedAt: number } | null {
      const row = db.select().from(s.externalCache).where(eq(s.externalCache.key, key)).get();
      if (!row) return null;
      try {
        return { value: JSON.parse(row.payload) as T, fetchedAt: row.fetchedAt };
      } catch {
        return null;
      }
    },

    set(key: string, source: string, value: unknown, ttlMs: number): void {
      const now = Date.now();
      const values = { source, payload: JSON.stringify(value), fetchedAt: now, expiresAt: now + ttlMs };
      db.insert(s.externalCache)
        .values({ key, ...values })
        .onConflictDoUpdate({ target: s.externalCache.key, set: values })
        .run();
    },

    purgeExpired(olderThanMs = 30 * 86_400_000): void {
      db.delete(s.externalCache).where(lt(s.externalCache.expiresAt, Date.now() - olderThanMs)).run();
    },

    clear(): void {
      db.delete(s.externalCache).run();
    },
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export function createAssistantRepository(db: AppDatabase) {
  return {
    list(limit = 100): ChatMessage[] {
      const rows = db.select().from(s.assistantMessages).orderBy(desc(s.assistantMessages.createdAt)).limit(limit).all();
      return rows
        .reverse()
        .map((r) => ({ id: r.id, role: r.role as ChatMessage['role'], content: r.content, createdAt: r.createdAt }));
    },
    add(role: ChatMessage['role'], content: string): ChatMessage {
      const msg = { id: newId(), role, content, createdAt: Date.now() };
      db.insert(s.assistantMessages).values(msg).run();
      emitChange(['assistant']);
      return msg;
    },
    clear(): void {
      db.delete(s.assistantMessages).run();
      emitChange(['assistant']);
    },
  };
}

export function createMetaRepository(db: AppDatabase) {
  return {
    get(key: string): string | null {
      return db.select().from(s.syncMeta).where(eq(s.syncMeta.key, key)).get()?.value ?? null;
    },
    set(key: string, value: string): void {
      db.insert(s.syncMeta).values({ key, value }).onConflictDoUpdate({ target: s.syncMeta.key, set: { value } }).run();
    },
    /** Tombstones written since a timestamp (for a future sync push). */
    deletionsSince(ts: number) {
      return db
        .select()
        .from(s.deletedRecords)
        .where(sql`${s.deletedRecords.deletedAt} > ${ts}`)
        .orderBy(asc(s.deletedRecords.deletedAt))
        .all();
    },
  };
}
