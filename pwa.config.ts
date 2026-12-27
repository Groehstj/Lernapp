import type { VitePWAOptions } from 'vite-plugin-pwa';

/**
 * PWA configuration (ADR-04, ARCHITECTURE.md §7). Precache every app file so the app starts
 * offline (NF-OFF-01); `prompt` waits for the user before activating a new version, so a running
 * study session is never reloaded automatically (NF-OFF-03).
 */
export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'prompt',
  // Registration happens in the bundle (virtual:pwa-register/react): no inline script, CSP stays strict.
  injectRegister: false,
  includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
  manifest: {
    name: 'Lernapp',
    short_name: 'Lernapp',
    description: 'Karteikarten lernen – offline, privat, auf allen Geräten.',
    lang: 'de',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f7f8fa',
    theme_color: '#2753c9',
    icons: [
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // mjs: the pdf.js worker (Phase 8), so source PDFs can be analysed offline too.
    globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest,woff2}'],
    // Hash routing: every navigation is index.html, so the fallback covers offline reloads.
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
  },
};
