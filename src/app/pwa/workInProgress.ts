import { useSyncExternalStore } from 'react';
import { AI_IMPORT_PARAM, PATHS } from '../paths';

function splitHash(hash: string): { path: string; params: URLSearchParams } {
  const [path = '', query = ''] = hash.replace(/^#/, '').split('?');
  return { path, params: new URLSearchParams(query) };
}

/**
 * True while work would be interrupted by reloading (hash routing, ADR-10): the study page, e.g.
 * `#/lernen?deck=…`, and an open AI import, e.g. `#/ki-karten?import=…`.
 */
export function isWorkInProgressHash(hash: string): boolean {
  const { path, params } = splitHash(hash);
  return path === PATHS.study || (path === PATHS.aiCards && params.has(AI_IMPORT_PARAM));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

/**
 * ARCHITECTURE.md §7.2: during a study session or an open AI import the update notice waits. The
 * service worker component lives outside the router, so it follows the URL hash directly.
 */
export function useWorkInProgress(): boolean {
  return useSyncExternalStore(subscribe, () => isWorkInProgressHash(window.location.hash));
}
