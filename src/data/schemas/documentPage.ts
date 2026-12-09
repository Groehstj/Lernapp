import { z } from 'zod';
import { idSchema, pageNumberSchema } from './common';

/** Composite key "<documentId>:<pageNumber>" makes re-analysing a page an idempotent put. */
export function createDocumentPageId(documentId: string, pageNumber: number): string {
  return `${documentId}:${String(pageNumber)}`;
}

export const documentPageSchema = z
  .object({
    id: z.string(),
    documentId: idSchema,
    pageNumber: pageNumberSchema,
    pageLabel: z.string().nullable(),
    text: z.string(),
    hasTextLayer: z.boolean(),
  })
  .refine((page) => page.id === createDocumentPageId(page.documentId, page.pageNumber), {
    error: 'id must be "<documentId>:<pageNumber>"',
    path: ['id'],
  });

export type DocumentPage = z.infer<typeof documentPageSchema>;
