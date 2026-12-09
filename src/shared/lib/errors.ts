/**
 * Error classes per ARCHITECTURE.md §9. Every error carries a German message for the user
 * (with a suggestion what to do) and a technical detail for the log. The detail must never
 * contain card contents or document texts.
 */

export type AppErrorCode = 'VALIDATION' | 'STORAGE' | 'IMPORT' | 'UNEXPECTED';

export interface AppErrorOptions {
  /** Technical description for logs; no user content. */
  detail: string;
  /** Overrides the default German user message of the error class. */
  userMessage?: string;
  cause?: unknown;
}

export const DEFAULT_USER_MESSAGES: Readonly<Record<AppErrorCode, string>> = {
  VALIDATION: 'Die Eingabe ist ungültig. Bitte prüfe die markierten Angaben.',
  STORAGE:
    'Die Daten konnten nicht gespeichert werden. Bitte gib Speicherplatz frei und exportiere zur Sicherheit ein Backup.',
  IMPORT:
    'Die Datei bzw. Antwort konnte nicht importiert werden. Bitte prüfe das Format und versuche es erneut.',
  UNEXPECTED:
    'Ein unerwarteter Fehler ist aufgetreten. Bitte lade die App neu; wenn der Fehler bleibt, exportiere das Fehlerprotokoll in den Einstellungen.',
};

export abstract class AppError extends Error {
  readonly code: AppErrorCode;
  /** German message shown in the UI. */
  readonly userMessage: string;
  /** Technical detail for the log. */
  readonly detail: string;

  protected constructor(code: AppErrorCode, options: AppErrorOptions) {
    super(options.detail, { cause: options.cause });
    this.name = new.target.name;
    this.code = code;
    this.detail = options.detail;
    this.userMessage = options.userMessage ?? DEFAULT_USER_MESSAGES[code];
  }
}

export class ValidationError extends AppError {
  constructor(options: AppErrorOptions) {
    super('VALIDATION', options);
  }
}

export class StorageError extends AppError {
  constructor(options: AppErrorOptions) {
    super('STORAGE', options);
  }
}

export class ImportError extends AppError {
  constructor(options: AppErrorOptions) {
    super('IMPORT', options);
  }
}

export class UnexpectedError extends AppError {
  constructor(options: AppErrorOptions) {
    super('UNEXPECTED', options);
  }
}

/** Wraps anything thrown into an AppError so callers can always show a German message. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return new UnexpectedError({ detail, cause: error });
}
