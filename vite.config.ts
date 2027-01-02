import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { pwaOptions } from './pwa.config.ts';

/**
 * The React Fast Refresh preamble is injected as an inline <script> during `vite dev`,
 * which the strict production CSP (script-src 'self') blocks. Relax script-src only for
 * the dev server so the production build keeps the CSP from ARCHITECTURE.md §8 unchanged.
 */
function devOnlyInlineScriptCsp(): Plugin {
  return {
    name: 'lernapp:dev-only-inline-script-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace("script-src 'self';", "script-src 'self' 'unsafe-inline';");
    },
  };
}

/** Fonts (KaTeX) stay files: data: URIs are blocked by the CSP's font-src 'self' (ARCHITECTURE.md §8). */
const FONT_FILE = /.(woff2?|ttf|otf|eot)$/i;

/** The version shown under "Über die App" and recorded in logs, migrations and backups. */
const APP_VERSION = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

export default defineConfig({
  // Repository name on GitHub Pages (ADR-10); all asset URLs are resolved against it.
  base: '/Lernapp/',
  plugins: [react(), tailwindcss(), VitePWA(pwaOptions), devOnlyInlineScriptCsp()],
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(APP_VERSION) },
  build: {
    assetsInlineLimit: (filePath) => (FONT_FILE.test(filePath) ? false : undefined),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    // Editor component tests render several toolbars and live queries; under full parallel load
    // (and on CI runners) they need more than the 5 s default.
    testTimeout: 15_000,
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      // Minimum line coverage per area (TESTING.md §6).
      thresholds: {
        lines: 70,
        'src/domain/**': { lines: 90 },
        'src/data/**': { lines: 85 },
        'src/features/ai-import/**/*.ts': { lines: 85 },
        'src/features/backup/**/*.ts': { lines: 85 },
      },
    },
  },
});
