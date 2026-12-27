/**
 * Lets "Nach Updates suchen" (F-SET-05) reach the service worker registration, which the app shell
 * obtains outside the router (ADR-04). A found update then shows the usual update notice.
 */
export type UpdateCheckResult = 'available' | 'upToDate' | 'failed' | 'unavailable';

let current: ServiceWorkerRegistration | undefined;

export function rememberRegistration(registration: ServiceWorkerRegistration | undefined): void {
  current = registration;
}

export async function checkForUpdate(): Promise<UpdateCheckResult> {
  if (!current) {
    return 'unavailable';
  }
  try {
    await current.update();
  } catch {
    // Offline or the server is unreachable; the caller tells the user to retry.
    return 'failed';
  }
  return current.installing || current.waiting ? 'available' : 'upToDate';
}
