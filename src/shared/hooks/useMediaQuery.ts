import { useSyncExternalStore } from 'react';

/**
 * Whether a CSS media query matches, kept up to date. Without matchMedia (jsdom) it reports a
 * match, so components stay rendered in tests.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') {
        return () => undefined;
      }
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    () => typeof window.matchMedia !== 'function' || window.matchMedia(query).matches,
  );
}
