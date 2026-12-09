import { z } from 'zod';
import {
  aiDensitySchema,
  idSchema,
  nonNegativeIntSchema,
  timestampSchema,
  uniqueIdArraySchema,
} from './common';

export const aiGenerationStatusSchema = z.enum([
  'awaiting_response',
  'reviewing',
  'completed',
  'discarded',
]);

export const aiGenerationSchema = z
  .object({
    id: idSchema,
    documentId: idSchema.nullable(),
    documentTitle: z.string().min(1),
    pageRange: z.string().nullable(),
    focus: z.string().nullable(),
    density: aiDensitySchema,
    promptId: z.string().min(1),
    promptVersion: z.string().min(1),
    formatVersion: z.int().positive().nullable(),
    targetDeckId: idSchema.nullable(),
    targetTagIds: uniqueIdArraySchema,
    status: aiGenerationStatusSchema,
    responseComplete: z.boolean().nullable(),
    responseNotes: z.string().nullable(),
    candidateCount: nonNegativeIntSchema,
    acceptedCount: nonNegativeIntSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine((gen) => gen.acceptedCount <= gen.candidateCount, {
    error: 'acceptedCount must not exceed candidateCount',
    path: ['acceptedCount'],
  });

export type AIDensity = z.infer<typeof aiDensitySchema>;
export type AIGenerationStatus = z.infer<typeof aiGenerationStatusSchema>;
export type AIGeneration = z.infer<typeof aiGenerationSchema>;
