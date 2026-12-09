import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ALLOWED_HOSTNAME = 'localhost';

test.describe('app shell', () => {
  test('start page renders and the navigation reaches every main area', async ({ page }) => {
    await page.goto('./');

    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    const areas = [
      { link: 'Decks', hash: '#/decks' },
      { link: 'KI-Karten', hash: '#/ki-karten' },
      { link: 'Einstellungen', hash: '#/einstellungen' },
      { link: 'Start', hash: '#/' },
    ];
    for (const area of areas) {
      await nav.getByRole('link', { name: area.link, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: area.link })).toBeVisible();
      expect(new URL(page.url()).hash).toBe(area.hash);
    }
  });

  test('deep link survives a reload (hash routing)', async ({ page }) => {
    await page.goto('./#/decks');
    await page.reload();

    await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible();
  });

  test('NF-SEC-02: no requests to hosts other than localhost', async ({ page }) => {
    const foreignRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      const isLocal = url.hostname === ALLOWED_HOSTNAME;
      const isInlineData = url.protocol === 'data:' || url.protocol === 'blob:';
      if (!isLocal && !isInlineData) {
        foreignRequests.push(request.url());
      }
    });

    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();
    for (const link of ['Decks', 'KI-Karten', 'Einstellungen']) {
      await page.getByRole('link', { name: link, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: link })).toBeVisible();
    }
    await page.waitForLoadState('networkidle');

    expect(foreignRequests).toEqual([]);
  });

  test('CSP from index.html is active and the app runs without violations', async ({ page }) => {
    const cspViolations: string[] = [];
    page.on('console', (message) => {
      if (/content[ -]security[ -]policy/i.test(message.text())) {
        cspViolations.push(message.text());
      }
    });

    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();

    const csp = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content');
    expect(csp).toContain("script-src 'self';");
    expect(cspViolations).toEqual([]);
  });

  test('start page has no serious or critical accessibility violations', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    const severe = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );

    expect(severe.map((violation) => violation.id)).toEqual([]);
  });
});
