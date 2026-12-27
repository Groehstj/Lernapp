import { z } from 'zod';
import { aiDensitySchema, idSchema, nonNegativeIntSchema, timestampSchema } from './common';

/** The settings table holds exactly one record with this key (DATABASE.md §4.15). */
export const SETTINGS_ID = 'app';

/** F-FSRS-02: allowed range of the desired retention. */
export const DESIRED_RETENTION_MIN = 0.7;
export const DESIRED_RETENTION_MAX = 0.97;

export const themeSchema = z.enum(['system', 'light', 'dark']);

export const settingsSchema = z.object({
  id: z.literal(SETTINGS_ID),
  theme: themeSchema,
  newCardsPerDay: nonNegativeIntSchema,
  reviewsPerDay: nonNegativeIntSchema,
  dayStartHour: z.int().min(0).max(23),
  dailyGoal: z.int().positive().nullable(),
  desiredRetention: z.number().min(DESIRED_RETENTION_MIN).max(DESIRED_RETENTION_MAX),
  maximumIntervalDays: z.int().positive(),
  enableFuzz: z.boolean(),
  fsrsParameters: z.array(z.number()).nullable(),
  fsrsParametersVersion: z.string().nullable(),
  aiDefaultDensity: aiDensitySchema,
  aiDuplicateThreshold: z.number().min(0.5).max(1),
  backupReminderDays: nonNegativeIntSchema,
  lastBackupAt: timestampSchema.nullable(),
  deviceId: idSchema,
  onboardingDone: z.boolean(),
  updatedAt: timestampSchema,
});

export type Theme = z.infer<typeof themeSchema>;
export type Settings = z.infer<typeof settingsSchema>;

/** F-GOAL-02: a study day starts at 04:00 unless the user changes it. */
export const DEFAULT_DAY_START_HOUR = 4;

/** Defaults per DATABASE.md §4.15; deviceId and time are parameters to keep this pure. */
export function createDefaultSettings(deviceId: string, now: number): Settings {
  return {
    id: SETTINGS_ID,
    theme: 'system',
    newCardsPerDay: 20,
    reviewsPerDay: 200,
    dayStartHour: DEFAULT_DAY_START_HOUR,
    dailyGoal: null,
    desiredRetention: 0.9,
    maximumIntervalDays: 36_500,
    enableFuzz: true,
    fsrsParameters: null,
    fsrsParametersVersion: null,
    aiDefaultDensity: 'medium',
    aiDuplicateThreshold: 0.85,
    backupReminderDays: 7,
    lastBackupAt: null,
    deviceId,
    onboardingDone: false,
    updatedAt: now,
  };
}
