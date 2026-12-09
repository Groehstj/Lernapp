import { z } from 'zod';
import { idSchema, pageNumberSchema, timestampSchema } from './common';

export const QUOTE_MAX_LENGTH = 300;

export const sourceReferenceSchema = z
  .object({
    id: idSchema,
    flashcardId: idSchema,
    documentId: idSchema.nullable(),
    documentTitle: z.string().min(1),
    topic: z.string().nullable(),
    pageStart: pageNumberSchema.nullable(),
    pageEnd: pageNumberSchema.nullable(),
    pageLabel: z.string().nullable(),
    quote: z.string().max(QUOTE_MAX_LENGTH).nullable(),
    verified: z.boolean(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine((ref) => ref.pageStart === null || ref.pageEnd === null || ref.pageEnd >= ref.pageStart, {
    error: 'pageEnd must not be before pageStart',
    path: ['pageEnd'],
  });

export type SourceReference = z.infer<typeof sourceReferenceSchema>;
