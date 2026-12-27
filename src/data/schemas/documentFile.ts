import { z } from 'zod';
import { binarySchema, idSchema } from './common';

/**
 * The bytes of a source PDF (DATABASE.md §4.9a), apart from the document so lists stay small.
 * Stored as ArrayBuffer like media, because WebKit cannot store Blobs in IndexedDB.
 */
export const documentFileSchema = z.object({
  documentId: idSchema,
  data: binarySchema,
});

export type DocumentFile = z.infer<typeof documentFileSchema>;
