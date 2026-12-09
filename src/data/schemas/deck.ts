import { z } from 'zod';
import { idSchema, isTrimmed, timestampSchema } from './common';

export const DECK_NAME_MAX_LENGTH = 100;
export const DECK_DESCRIPTION_MAX_LENGTH = 2_000;

export const deckSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  name: z.string().min(1).max(DECK_NAME_MAX_LENGTH).refine(isTrimmed, 'name must be trimmed'),
  nameNormalized: z.string().min(1).max(DECK_NAME_MAX_LENGTH),
  description: z.string().max(DECK_DESCRIPTION_MAX_LENGTH).optional(),
  sortOrder: z.number(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export type Deck = z.infer<typeof deckSchema>;
