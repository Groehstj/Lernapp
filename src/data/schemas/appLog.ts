import { z } from 'zod';
import { timestampSchema } from './common';

/** Only the newest entries are kept so the log cannot grow without bound (ARCHITECTURE.md §9). */
export const MAX_LOG_ENTRIES = 500;

export const appLogLevelSchema = z.enum(['warn', 'error']);

export const appLogSchema = z.object({
  // Auto-incremented by Dexie, therefore absent before the first write.
  id: z.int().positive().optional(),
  level: appLogLevelSchema,
  code: z.string().min(1),
  message: z.string(),
  context: z.string().nullable(),
  appVersion: z.string().min(1),
  createdAt: timestampSchema,
});

export type AppLogLevel = z.infer<typeof appLogLevelSchema>;
export type AppLog = z.infer<typeof appLogSchema>;
