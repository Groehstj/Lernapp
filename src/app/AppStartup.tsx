import { useEffect } from 'react';
import { settingsRepository } from '../data/repositories/settingsRepository';
import { useSettings } from '../features/settings/hooks/useSettings';
import { toAppError } from '../shared/lib/errors';
import { logger } from '../shared/lib/logger';
import { applyTheme } from '../shared/lib/theme';
import { useToast } from '../shared/ui';

/**
 * Start-up side effects without UI: create the settings record on the first start and keep
 * the document theme in sync with the setting (F-SET-01).
 */
export function AppStartup() {
  const toast = useToast();
  const settings = useSettings();
  const theme = settings?.theme ?? 'system';

  useEffect(() => {
    settingsRepository.ensure(Date.now()).catch((error: unknown) => {
      const appError = toAppError(error);
      logger.error('Creating settings failed', { code: appError.code, detail: appError.detail });
      toast.show({ message: appError.userMessage, tone: 'error' });
    });
  }, [toast]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return null;
}
