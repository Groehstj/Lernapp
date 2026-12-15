/**
 * Renders the PWA PNG icons from public/favicon.svg with the Playwright Chromium that the
 * project already uses for E2E tests, so no image library is needed.
 * Run after changing the SVG: `node scripts/generateIcons.ts`
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const PUBLIC_DIR = resolve(import.meta.dirname, '..', 'public');
const MASKABLE_BACKGROUND = '#2753c9';
// Maskable icons must keep their content inside the central 80 % safe zone.
const MASKABLE_CONTENT_SCALE = 0.7;

interface IconSpec {
  file: string;
  size: number;
  maskable: boolean;
}

const ICONS: readonly IconSpec[] = [
  { file: 'pwa-192x192.png', size: 192, maskable: false },
  { file: 'pwa-512x512.png', size: 512, maskable: false },
  { file: 'maskable-512x512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
];

function iconHtml(svg: string, spec: IconSpec): string {
  const contentSize = spec.maskable ? spec.size * MASKABLE_CONTENT_SCALE : spec.size;
  const background = spec.maskable ? MASKABLE_BACKGROUND : 'transparent';
  return `<html><body style="margin:0;width:${String(spec.size)}px;height:${String(spec.size)}px;display:grid;place-items:center;background:${background}">
    <div style="width:${String(contentSize)}px;height:${String(contentSize)}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
  </body></html>`;
}

const svg = await readFile(resolve(PUBLIC_DIR, 'favicon.svg'), 'utf8');
const browser = await chromium.launch();
try {
  for (const spec of ICONS) {
    const page = await browser.newPage({ viewport: { width: spec.size, height: spec.size } });
    await page.setContent(iconHtml(svg, spec));
    await page.screenshot({
      path: resolve(PUBLIC_DIR, spec.file),
      omitBackground: !spec.maskable,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
