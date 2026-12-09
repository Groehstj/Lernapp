/** Fallback when the build does not inject a version (e.g. in unit tests). */
const UNKNOWN_APP_VERSION = 'unknown';

/** App version recorded in logs and the migration history. */
export const APP_VERSION: string =
  (import.meta.env['VITE_APP_VERSION'] as string | undefined) ?? UNKNOWN_APP_VERSION;
