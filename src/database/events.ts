import type { TableName } from './types';

/**
 * Minimal change bus. Repositories announce which logical tables they wrote; hooks
 * re-run their loaders only when one of their tables changed. This keeps the Home
 * screen instant after an add/edit/delete without polling and without re-rendering
 * screens that do not care.
 */
type Listener = (tables: ReadonlySet<TableName>) => void;

const listeners = new Set<Listener>();
const versions = new Map<TableName, number>();
let pending: Set<TableName> | null = null;

export function emitChange(tables: readonly TableName[]): void {
  for (const t of tables) versions.set(t, (versions.get(t) ?? 0) + 1);
  // Coalesce bursts (a copy-day writes dozens of rows) into one notification.
  if (pending) {
    for (const t of tables) pending.add(t);
    return;
  }
  pending = new Set(tables);
  queueMicrotask(() => {
    const batch = pending ?? new Set<TableName>();
    pending = null;
    for (const l of listeners) l(batch);
  });
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const tableVersion = (t: TableName): number => versions.get(t) ?? 0;
