import type { Transaction } from 'dexie';

/**
 * One schema migration in Flyway style (DATABASE.md §7). A published migration is never
 * changed; schema changes always add a new one.
 */
export interface Migration {
  /** Dexie schema version; contiguous from 1. */
  readonly version: number;
  readonly description: string;
  /** Dexie store definitions of this version (changed tables only; `null` deletes a table). */
  readonly stores: Readonly<Record<string, string | null>>;
  /** Data transformation; runs inside the upgrade transaction, so a failure keeps the old state. */
  readonly upgrade?: (tx: Transaction) => Promise<void> | void;
}

/** A migration together with its script (file) name, e.g. `V001__initial_schema`. */
export interface RegisteredMigration extends Migration {
  readonly script: string;
}
