import { newId } from '@/utils/id';
import * as s from '../schema';
import type { AppDatabase } from '../types';

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0] | AppDatabase;

/** Records a hard delete so a future sync adapter can propagate it. */
export function tombstone(tx: Tx, tableName: string, recordId: string): void {
  tx.insert(s.deletedRecords).values({ id: newId(), tableName, recordId, deletedAt: Date.now() }).run();
}
