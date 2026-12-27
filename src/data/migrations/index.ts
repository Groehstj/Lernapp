import type { RegisteredMigration } from './types';
import { V001 } from './V001__initial_schema';
import { V002 } from './V002__add_document_files';

export type { Migration, RegisteredMigration } from './types';

/**
 * All migrations in ascending order (DATABASE.md §7). `script` must equal the file name;
 * migrations.test.ts checks order, gaps and naming.
 */
export const MIGRATIONS: readonly RegisteredMigration[] = [
  { ...V001, script: 'V001__initial_schema' },
  { ...V002, script: 'V002__add_document_files' },
];
