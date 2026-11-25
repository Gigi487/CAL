/**
 * Sync is designed in but not active (the user chose a local-only app).
 *
 * What is already in place:
 * - every row has a UUID primary key and created_at / updated_at (ms);
 * - hard deletes write a tombstone to `deleted_records`;
 * - `sync_meta` stores cursors such as `last_pushed_at` / `last_pulled_at`.
 *
 * A cloud backend plugs in by implementing SyncAdapter and registering it with
 * `setSyncAdapter`. `runSync` then pushes rows changed since the last cursor plus
 * tombstones, pulls remote changes and resolves conflicts last-writer-wins on
 * updated_at. Until an adapter is registered, the app reports "local only".
 */

export interface SyncChangeSet {
  since: number;
  tables: Record<string, unknown[]>;
  deletions: { tableName: string; recordId: string; deletedAt: number }[];
}

export interface SyncAdapter {
  readonly name: string;
  isAuthenticated(): Promise<boolean>;
  push(changes: SyncChangeSet): Promise<void>;
  pull(since: number): Promise<SyncChangeSet>;
}

let adapter: SyncAdapter | null = null;

export function setSyncAdapter(a: SyncAdapter | null): void {
  adapter = a;
}

export function getSyncStatus(): { enabled: boolean; adapter: string | null } {
  return { enabled: adapter != null, adapter: adapter?.name ?? null };
}
