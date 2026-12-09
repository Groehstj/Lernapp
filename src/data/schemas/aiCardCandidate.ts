import { z } from 'zod';
import { idSchema, nonNegativeIntSchema, timestampSchema } from './common';

export const aiCardCandidateStatusSchema = z.enum(['pending', 'selected', 'rejected', 'accepted']);

/**
 * Candidates are stored even when the imported card is invalid (quality issue "INVALID",
 * AI.md §8), so content fields are deliberately not length-checked here; the import
 * validation records violations in `validationErrors` instead.
 */
export const aiCardCandidateSchema = z.object({
  id: idSchema,
  generationId: idSchema,
  position: nonNegativeIntSchema,
  front: z.string(),
  back: z.string(),
  topic: z.string().nullable(),
  pageStart: z.int().nullable(),
  pageEnd: z.int().nullable(),
  quote: z.string().nullable(),
  quoteVerified: z.boolean(),
  qualityIssues: z.array(z.string().min(1)),
  validationErrors: z.array(z.string()),
  status: aiCardCandidateStatusSchema,
  edited: z.boolean(),
  acceptedFlashcardId: idSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export type AICardCandidateStatus = z.infer<typeof aiCardCandidateStatusSchema>;
export type AICardCandidate = z.infer<typeof aiCardCandidateSchema>;
