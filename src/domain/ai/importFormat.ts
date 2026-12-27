import { z } from 'zod';

/** Import format of Claude's answer (AI.md §4). */
export const AI_IMPORT_FORMAT = 'lernapp-cards';
export const AI_IMPORT_FORMAT_VERSION = 1;
/** AI.md §5 rule 4 */
export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
export const MAX_CARDS = 500;

export const CARD_LIMITS = {
  front: { min: 5, max: 500 },
  back: { min: 1, max: 2000 },
  quote: { min: 10, max: 300 },
  topic: { min: 1, max: 80 },
} as const;

/** Above this many characters the back only gets a hint (`TOO_LONG`, AI.md §8). */
export const LONG_BACK_LENGTH = 600;

/**
 * Stage 1 (AI.md §6): the overall structure. Cards stay `unknown` here because a single
 * invalid card must not reject the whole answer (stage 2 checks each card).
 */
export const responseSchema = z.object({
  format: z.string(),
  formatVersion: z.int().positive(),
  promptVersion: z.string().optional(),
  document: z.object({
    title: z.string().trim().min(1).max(200),
    pageRange: z.string().optional(),
  }),
  complete: z.boolean().optional(),
  cards: z.array(z.unknown()).min(1).max(MAX_CARDS),
  notes: z.string().optional(),
});

export type AIResponse = z.infer<typeof responseSchema>;

/** Card fields with only their types checked; lengths are checked after cleaning. */
export const rawCardSchema = z.object({
  front: z.string(),
  back: z.string(),
  pageStart: z.int().positive().optional(),
  pageEnd: z.int().positive().optional(),
  quote: z.string().optional(),
  topic: z.string().optional(),
});
