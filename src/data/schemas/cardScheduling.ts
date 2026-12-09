import { z } from 'zod';
import {
  cardStateSchema,
  difficultySchema,
  idSchema,
  nonNegativeIntSchema,
  timestampSchema,
} from './common';

export const cardSchedulingSchema = z.object({
  flashcardId: idSchema,
  state: cardStateSchema,
  due: timestampSchema,
  stability: z.number().nonnegative(),
  difficulty: difficultySchema,
  elapsedDays: z.number().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  learningSteps: nonNegativeIntSchema,
  reps: nonNegativeIntSchema,
  lapses: nonNegativeIntSchema,
  lastReview: timestampSchema.nullable(),
  newPosition: z.number(),
  updatedAt: timestampSchema,
});

export type CardState = z.infer<typeof cardStateSchema>;
export type CardScheduling = z.infer<typeof cardSchedulingSchema>;
