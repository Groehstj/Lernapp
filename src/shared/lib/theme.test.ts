import { describe, expect, it } from 'vitest';
import { applyTheme, themeAttribute } from './theme';

describe('theme', () => {
  it('F-SET-01: maps explicit themes to the attribute and system to none', () => {
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
    expect(themeAttribute('system')).toBeNull();
  });

  it('F-SET-01: applyTheme sets and removes data-theme', () => {
    const root = document.createElement('html');

    applyTheme('dark', root);
    expect(root.getAttribute('data-theme')).toBe('dark');

    applyTheme('system', root);
    expect(root.hasAttribute('data-theme')).toBe(false);
  });
});
