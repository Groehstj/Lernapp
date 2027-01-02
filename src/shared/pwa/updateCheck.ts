import { logger } from '../lib/logger';

/**
 * Lets "Nach Updates suchen" (F-SET-05) reach the service worker registration, which the app shell
 * obtains outside the router (ADR-04). A found update then shows the usual update notice.
 */
export type UpdateCheckResult = 'available' | 'upToDate' | 'failed' | 'unavailable';

let current: ServiceWorkerRegistration | undefined;
let showUpdateNotice: () => void = () => undefined;

/**
 * `showNotice` brings the update notice back: a version that was already waiting (and dismissed
 * with "Später") raises no new event, so the check has to ask for the notice itself.
 */
export function rememberRegistration(
  registration: ServiceWorkerRegistration | undefined,
  showNotice: () => void = () => undefined,
): void {
  current = registration;
  showUpdateNotice = showNotice;
}

export async function checkForUpdate(): Promise<UpdateCheckResult> {
  if (!current) {
    return 'unavailable';
  }
  try {
    await current.update();
  } catch (error) {
    // Offline or the server is unreachable; the caller tells the user to retry.
    logger.debug('Manual update check failed', { error });
    return 'failed';
  }
  if (current.waiting) {
    showUpdateNotice();
    return 'available';
  }
  // A new version that is still installing announces itself once it is waiting.
  return current.installing ? 'available' : 'upToDate';
}
