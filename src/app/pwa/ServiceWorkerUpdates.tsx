import { useRegisterSW } from 'virtual:pwa-register/react';
import { logger } from '../../shared/lib/logger';
import { useStudyInProgress } from './studyInProgress';
import { UpdatePrompt } from './UpdatePrompt';

// How often an open app looks for a new deployment; the browser also checks on every start.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Registers the service worker (ADR-04) and shows the update notice when one is waiting. */
export function ServiceWorkerUpdates() {
  const studying = useStudyInProgress();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) {
        setInterval(() => {
          registration.update().catch((error: unknown) => {
            // Offline is the normal case here, not an error worth bothering the user with.
            logger.debug('Service worker update check failed', { error });
          });
        }, UPDATE_CHECK_INTERVAL_MS);
      }
    },
    onRegisterError(error: unknown) {
      logger.error('Service worker registration failed', { error });
    },
  });

  return (
    <UpdatePrompt
      visible={needRefresh && !studying}
      onUpdate={() => {
        updateServiceWorker().catch((error: unknown) => {
          logger.error('Activating the new service worker failed', { error });
        });
      }}
      onDismiss={() => {
        setNeedRefresh(false);
      }}
    />
  );
}
