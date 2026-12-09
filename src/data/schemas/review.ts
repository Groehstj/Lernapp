import { z } from 'zod';
import {
  cardStateSchema,
  difficultySchema,
  idSchema,
  nonNegativeIntSchema,
  ratingSchema,
  timestampSchema,
} from './common';

/** Durations are capped so that a card left open does not distort statistics. */
export const MAX_REVIEW_DURATION_MS = 10 * 60 * 1000;

export const reviewSchema = z.object({
  id: idSchema,
  flashcardId: idSchema,
  sessionId: idSchema.nullable(),
  rating: ratingSchema,
  reviewedAt: timestampSchema,
  durationMs: z.int().nonnegative().max(MAX_REVIEW_DURATION_MS),
  stateBefore: cardStateSchema,
  dueBefore: timestampSchema,
  stabilityBefore: z.number().nonnegative(),
  difficultyBefore: difficultySchema,
  elapsedDays: z.number().nonnegative(),
  lastElapsedDays: z.number().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  learningStepsBefore: nonNegativeIntSchema,
  schedulerVersion: z.string().min(1),
});

export type Rating = z.infer<typeof ratingSchema>;
export type Review = z.infer<typeof reviewSchema>;
