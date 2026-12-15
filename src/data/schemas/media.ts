import { z } from 'zod';
import { binarySchema, idSchema, timestampSchema } from './common';

/** NF-PERF-04: images are compressed to at most 2 MB. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export const mediaMimeTypeSchema = z.enum(['image/webp', 'image/jpeg', 'image/png', 'image/gif']);

export const mediaSchema = z.object({
  id: idSchema,
  flashcardId: idSchema,
  data: binarySchema,
  mimeType: mediaMimeTypeSchema,
  fileName: z.string().optional(),
  width: z.int().positive(),
  height: z.int().positive(),
  sizeBytes: z.int().positive().max(MAX_IMAGE_BYTES),
  createdAt: timestampSchema,
});

export type MediaMimeType = z.infer<typeof mediaMimeTypeSchema>;
export type Media = z.infer<typeof mediaSchema>;
