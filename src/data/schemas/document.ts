import { z } from 'zod';
import { blobSchema, idSchema, nonNegativeIntSchema, timestampSchema } from './common';

export const documentStatusSchema = z.enum(['analyzing', 'ready', 'error']);

export const documentSchema = z
  .object({
    id: idSchema,
    fileName: z.string().min(1),
    title: z.string().min(1),
    pageCount: nonNegativeIntSchema,
    sizeBytes: nonNegativeIntSchema,
    sha256: z.string().regex(/^[0-9a-f]{64}$/, 'sha256 must be 64 lowercase hex characters'),
    // null after the user deleted only the PDF file (F-AI-12).
    file: blobSchema.nullable(),
    scannedPageCount: nonNegativeIntSchema,
    status: documentStatusSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine((doc) => doc.scannedPageCount <= doc.pageCount, {
    error: 'scannedPageCount must not exceed pageCount',
    path: ['scannedPageCount'],
  });

export type DocumentStatus = z.infer<typeof documentStatusSchema>;
// Named SourceDocument so it does not shadow the DOM type `Document`.
export type SourceDocument = z.infer<typeof documentSchema>;
