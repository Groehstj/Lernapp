/**
 * Browser platform checks and storage persistence (ARCHITECTURE.md §7.3). This is an adapter:
 * the UI uses it through hooks, tests pass fake navigator/window objects.
 */

interface NavigatorLike {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}

/** iPhone, iPad and iPadOS (which reports itself as "MacIntel" with a touch screen). */
export function isIos(nav: NavigatorLike = navigator): boolean {
  if (/iPad|iPhone|iPod/.test(nav.userAgent)) {
    return true;
  }
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1;
}

interface WindowLike {
  matchMedia?: (query: string) => { matches: boolean };
  navigator: { standalone?: boolean };
}

/** True when running as an installed app instead of a browser tab. */
export function isStandalone(win: WindowLike = window as WindowLike): boolean {
  // iOS Safari exposes only the non-standard navigator.standalone.
  if (win.navigator.standalone === true) {
    return true;
  }
  return win.matchMedia?.('(display-mode: standalone)').matches ?? false;
}

export type PersistenceStatus = 'granted' | 'denied' | 'unsupported';

interface StorageLike {
  persist?: () => Promise<boolean>;
  persisted?: () => Promise<boolean>;
}

function currentStorage(): StorageLike | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage;
}

function toStatus(granted: boolean): PersistenceStatus {
  return granted ? 'granted' : 'denied';
}

/** Asks the browser to never evict the app's data; returns the resulting status. */
export async function requestPersistentStorage(
  storage: StorageLike | undefined = currentStorage(),
): Promise<PersistenceStatus> {
  if (!storage?.persist) {
    return 'unsupported';
  }
  return toStatus(await storage.persist());
}

/** Reads the status without prompting the user. */
export async function getPersistenceStatus(
  storage: StorageLike | undefined = currentStorage(),
): Promise<PersistenceStatus> {
  if (!storage?.persisted) {
    return 'unsupported';
  }
  return toStatus(await storage.persisted());
}

export interface StorageUsage {
  usedBytes: number;
  quotaBytes: number;
}

interface EstimateStorage {
  estimate?: () => Promise<StorageEstimate>;
}

/** F-BAK-09: storage the app occupies; null when the browser does not report it. */
export async function getStorageUsage(
  storage: EstimateStorage | undefined = currentStorage() as EstimateStorage | undefined,
): Promise<StorageUsage | null> {
  if (!storage?.estimate) {
    return null;
  }
  const estimate = await storage.estimate();
  if (estimate.usage === undefined || estimate.quota === undefined) {
    return null;
  }
  return { usedBytes: estimate.usage, quotaBytes: estimate.quota };
}
