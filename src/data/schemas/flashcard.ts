import { z } from 'zod';
import { idSchema, timestampSchema, uniqueIdArraySchema } from './common';

export const CARD_SIDE_MAX_LENGTH = 20_000;

/** Only "basic" in version 1; the field exists so further study modes need no migration (F-FUT-02). */
export const cardTypeSchema = z.enum(['basic']);
export const cardOriginSchema = z.enum(['manual', 'ai', 'import', 'duplicate']);

const cardSideSchema = z.string().min(1).max(CARD_SIDE_MAX_LENGTH);

export const flashcardSchema = z
  .object({
    id: idSchema,
    deckId: idSchema,
    front: cardSideSchema,
    back: cardSideSchema,
    tagIds: uniqueIdArraySchema,
    cardType: cardTypeSchema,
    origin: cardOriginSchema,
    aiGenerationId: idSchema.nullable(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine((card) => card.aiGenerationId === null || card.origin === 'ai', {
    error: 'aiGenerationId is only allowed for origin "ai"',
    path: ['aiGenerationId'],
  });

export type CardType = z.infer<typeof cardTypeSchema>;
export type CardOrigin = z.infer<typeof cardOriginSchema>;
export type Flashcard = z.infer<typeof flashcardSchema>;
