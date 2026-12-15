import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import {
  settingsRepository,
  type SettingsPatch,
} from '../../../data/repositories/settingsRepository';
import type { Settings } from '../../../data/schemas';
import { toAppError } from '../../../shared/lib/errors';
import { logger } from '../../../shared/lib/logger';
import { getPersistenceStatus, type PersistenceStatus } from '../../../shared/lib/platform';
import { useToast } from '../../../shared/ui';

/** Live settings; undefined while loading or before the first start created them. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(() => settingsRepository.get());
}

/** Saves a settings change; failures are logged and shown as a German toast. */
export function useUpdateSettings(): (patch: SettingsPatch) => Promise<boolean> {
  const toast = useToast();
  return useCallback(
    async (patch: SettingsPatch) => {
      try {
        await settingsRepository.update(patch, Date.now());
        return true;
      } catch (error) {
        const appError = toAppError(error);
        logger.error('Saving settings failed', { code: appError.code, detail: appError.detail });
        toast.show({ message: appError.userMessage, tone: 'error' });
        return false;
      }
    },
    [toast],
  );
}

/** Persistent-storage status for the settings page; undefined while checking. */
export function usePersistenceStatus(): PersistenceStatus | undefined {
  const [status, setStatus] = useState<PersistenceStatus>();
  useEffect(() => {
    let active = true;
    getPersistenceStatus()
      .then((result) => {
        if (active) {
          setStatus(result);
        }
      })
      .catch((error: unknown) => {
        logger.warn('Reading persistence status failed', { error });
        if (active) {
          setStatus('unsupported');
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return status;
}
