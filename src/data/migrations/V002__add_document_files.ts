import type { Migration } from './types';

/**
 * PDF bytes move from `documents.file` into their own table (DATABASE.md §4.9a), so listing
 * documents never loads whole PDFs. `documents.file` stays as a deprecated field that is always
 * null (§7 rule 7: removed two versions later at the earliest).
 */
export const V002: Migration = {
  version: 2,
  description: 'Add document files',
  stores: { documentFiles: 'documentId' },
  upgrade: async (tx) => {
    const documents = tx.table<{ id: string; file: unknown }, string>('documents');
    const withFile = await documents.filter((document) => document.file != null).toArray();
    await tx
      .table('documentFiles')
      .bulkPut(withFile.map((document) => ({ documentId: document.id, data: document.file })));
    await documents.toCollection().modify((document) => {
      document.file = null;
    });
  },
};
