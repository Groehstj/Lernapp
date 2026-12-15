import { useCallback } from 'react';
import { toAppError, ValidationError, type AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { useToast } from '../ui';

export type ActionResult<T> = { ok: true; value: T } | { ok: false; error: AppError };

export interface RunActionOptions {
  /** Toast after success, e.g. "Deck angelegt." (DESIGN.md §11.4: saving is confirmed). */
  successMessage?: string;
  /**
   * Validation errors are shown at the form field instead of a toast when the caller handles
   * them; other errors always produce a toast.
   */
  inlineValidation?: boolean;
}

/**
 * Runs a write through a hook-level service call and reports the outcome to the user
 * (ARCHITECTURE.md §9): success toast, German error message, and a log entry for unexpected
 * failures. Nothing is swallowed – the caller gets the error back to show it inline.
 */
export function useRunAction(): <T>(
  action: () => Promise<T>,
  options?: RunActionOptions,
) => Promise<ActionResult<T>> {
  const toast = useToast();
  return useCallback(
    async <T>(action: () => Promise<T>, options: RunActionOptions = {}) => {
      try {
        const value = await action();
        if (options.successMessage) {
          toast.show({ message: options.successMessage, tone: 'success' });
        }
        return { ok: true as const, value };
      } catch (caught) {
        const error = toAppError(caught);
        if (error instanceof ValidationError) {
          logger.warn('Action rejected by validation', { code: error.code, detail: error.detail });
        } else {
          logger.error('Action failed', { code: error.code, detail: error.detail });
        }
        if (!(options.inlineValidation && error instanceof ValidationError)) {
          toast.show({ message: error.userMessage, tone: 'error' });
        }
        return { ok: false as const, error };
      }
    },
    [toast],
  );
}
