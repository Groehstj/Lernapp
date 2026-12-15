import type { Theme } from '../../data/schemas';

/**
 * The value of `data-theme` on <html> for a theme setting (F-SET-01). "system" removes the
 * attribute so the CSS `color-scheme: light dark` follows the OS live, without a JS listener.
 */
export function themeAttribute(theme: Theme): 'light' | 'dark' | null {
  return theme === 'system' ? null : theme;
}

/** Applies the theme to the document root; the only place that touches data-theme. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  const value = themeAttribute(theme);
  if (value === null) {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', value);
  }
}
