import { z } from 'zod';
import { idSchema, isTrimmed, timestampSchema } from './common';

export const TAG_NAME_MAX_LENGTH = 50;

export const tagSchema = z.object({
  id: idSchema,
  // Commas are excluded because tags are entered as a comma-separated list.
  name: z
    .string()
    .min(1)
    .max(TAG_NAME_MAX_LENGTH)
    .refine((name) => !name.includes(','), 'name must not contain commas')
    .refine(isTrimmed, 'name must be trimmed'),
  nameNormalized: z.string().min(1).max(TAG_NAME_MAX_LENGTH),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export type Tag = z.infer<typeof tagSchema>;
