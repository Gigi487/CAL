import { useCallback, useMemo, useSyncExternalStore, type DependencyList } from 'react';
import { subscribe, tableVersion } from '@/database/events';
import type { TableName } from '@/database/types';

/**
 * Runs a synchronous repository loader and re-runs it whenever one of `tables` is
 * written (see database/events). Reads are local SQLite, so the first render already
 * has data: no loading flash for diary screens. Dependencies must be primitives.
 */
export function useDbQuery<T>(loader: () => T, deps: DependencyList, tables: readonly TableName[]): T {
  const tablesKey = tables.join('|');
  const subscribeToTables = useCallback(
    (onChange: () => void) =>
      subscribe((changed) => {
        if (tablesKey.split('|').some((t) => changed.has(t as TableName))) onChange();
      }),
    [tablesKey],
  );
  const version = useSyncExternalStore(subscribeToTables, () =>
    tablesKey.split('|').reduce((acc, t) => acc + tableVersion(t as TableName), 0),
  );
  const depsKey = JSON.stringify(deps);
  // The loader is re-created every render; it only needs to run when inputs or data change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => loader(), [depsKey, version]);
}
