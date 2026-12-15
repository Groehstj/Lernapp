import { LernappDatabase } from '../data/db';
import { createId } from '../shared/lib/ids';

/** A fresh, isolated IndexedDB per test (TESTING.md §2). */
export async function openTestDatabase(): Promise<LernappDatabase> {
  const database = new LernappDatabase(`lernapp-test-${createId()}`);
  await database.open();
  return database;
}

/** Deletion log entries as "<type>:<id>" for compact assertions. */
export async function deletionKeys(database: LernappDatabase): Promise<string[]> {
  return (await database.deletions.toArray()).map((entry) => entry.id).sort();
}

/** Simulates a full disk on the next write to the given table. */
export function quotaExceededError(): Error {
  return new DOMException('The quota has been exceeded.', 'QuotaExceededError');
}
