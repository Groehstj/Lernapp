import { logger } from './logger';

/**
 * Small adapter over sessionStorage (ARCHITECTURE.md §4: UI never touches browser storage
 * directly). Used to keep a running study session across opening the editor or a reload; the
 * data itself always lives in IndexedDB.
 */
export function readSessionValue(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch (error) {
    logger.warn('Reading session storage failed', { key, error });
    return null;
  }
}

export function writeSessionValue(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logger.warn('Writing session storage failed', { key, error });
  }
}

export function removeSessionValue(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch (error) {
    logger.warn('Clearing session storage failed', { key, error });
  }
}
