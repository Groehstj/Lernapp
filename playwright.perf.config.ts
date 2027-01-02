import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * NF-PERF-01..03 with 10 000 cards and 100 000 reviews in the real database (TESTING.md §5).
 * Kept out of the regular E2E run: restoring the library takes a while and Chromium suffices.
 */
export default defineConfig({
  ...base,
  testDir: 'tests/perf',
  timeout: 300_000,
  retries: 0,
  reporter: 'list',
  projects: [{ name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } }],
});
