import { useSyncExternalStore } from 'react';
import { PATHS } from '../paths';

/** True for the study route, e.g. `#/lernen?deck=…` (hash routing, ADR-10). */
export function isStudyHash(hash: string): boolean {
  const path = hash.replace(/^#/, '').split('?')[0];
  return path === PATHS.study;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

/**
 * ARCHITECTURE.md §7.2: while the study page is open the update notice waits. The service worker
 * component lives outside the router, so it follows the URL hash directly.
 */
export function useStudyInProgress(): boolean {
  return useSyncExternalStore(subscribe, () => isStudyHash(window.location.hash));
}
