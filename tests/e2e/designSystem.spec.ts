import { expect, test, type Page } from '@playwright/test';
import {
  isOnboardingStored,
  MAIN_AREAS,
  ONBOARDING_TITLE,
  openApp,
  severeAxeViolations,
} from './helpers';

const DESKTOP_BREAKPOINT_PX = 768;
const MIN_TOUCH_TARGET_PX = 44;
const PAGES = ['#/', '#/decks', '#/ki-karten', '#/suche', '#/einstellungen'] as const;

async function chooseTheme(page: Page, label: 'Hell' | 'Dunkel' | 'Wie System') {
  await page.goto('./#/einstellungen');
  await page.getByText(label, { exact: true }).click();
}

test.describe('layout and navigation (DESIGN.md §11.1)', () => {
  test('NF-PLAT-01: navigation matches the width and nothing scrolls horizontally', async ({
    page,
  }) => {
    await openApp(page);
    const viewport = page.viewportSize();
    if (!viewport) {
      throw new Error('viewport missing');
    }
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    const box = await nav.boundingBox();
    if (!box) {
      throw new Error('navigation not rendered');
    }

    if (viewport.width < DESKTOP_BREAKPOINT_PX) {
      // Bottom navigation: spans the width and sits at the bottom edge.
      expect(box.width).toBeGreaterThan(viewport.width * 0.9);
      expect(box.y + box.height).toBeGreaterThan(viewport.height - 120);
    } else {
      // Sidebar: narrow column on the left.
      expect(box.x).toBeLessThan(40);
      expect(box.width).toBeLessThan(320);
    }

    for (const hash of PAGES) {
      await page.goto(`./${hash}`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `horizontal overflow on ${hash}`).toBeLessThanOrEqual(0);
    }
  });

  test('NF-A11Y-04: navigation links and header search are at least 44 px high', async ({
    page,
  }) => {
    await openApp(page);
    const targets = [
      ...MAIN_AREAS.map((name) => page.getByRole('link', { name, exact: true })),
      page.getByRole('link', { name: 'Suche öffnen (Strg+K)' }),
    ];
    for (const target of targets) {
      const box = await target.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
  });

  test('NF-A11Y-02: keyboard reaches skip link and navigation and activates links', async ({
    page,
    browserName,
  }) => {
    // WebKit only tabs to links with the "Press Tab to highlight each item" option.
    test.skip(browserName === 'webkit', 'WebKit skips links on Tab by default');
    await openApp(page);
    // A fresh load starts sequential focus at the top of the document, as for a real user.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();

    const decks = page.getByRole('link', { name: 'Decks', exact: true });
    for (let i = 0; i < 6 && !(await decks.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(decks).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible();
  });

  test('every screen has a unique document title', async ({ page }) => {
    await openApp(page, '#/einstellungen');
    await expect(page).toHaveTitle('Einstellungen – Lernapp');
    await page.goto('./#/decks');
    await expect(page).toHaveTitle('Decks – Lernapp');
  });
});

test.describe('theme (F-SET-01)', () => {
  test('dark mode applies immediately and survives a reload', async ({ page }) => {
    await openApp(page);
    await chooseTheme(page, 'Dunkel');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe('rgb(18, 20, 24)');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await chooseTheme(page, 'Wie System');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  });

  test('"Wie System" follows the OS colour scheme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page);

    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe('rgb(18, 20, 24)');
  });

  for (const theme of ['Hell', 'Dunkel'] as const) {
    test(`NF-A11Y-01: no serious axe violations on any page (${theme})`, async ({ page }) => {
      await openApp(page);
      await chooseTheme(page, theme);
      for (const hash of PAGES) {
        await page.goto(`./${hash}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await severeAxeViolations(page), `${theme} ${hash}`).toEqual([]);
      }
    });
  }
});

test.describe('onboarding (Phase 2 task 7)', () => {
  test('appears once, keeps focus inside and passes axe', async ({ page, browserName }) => {
    await page.goto('./');
    const dialog = page.getByRole('dialog', { name: ONBOARDING_TITLE });
    await expect(dialog).toBeVisible();
    // Playwright's Firefox crashes the page while axe scans an open modal dialog (CI, 2026-12-15);
    // the same scan runs in Chromium and WebKit, so Firefox only covers the behaviour below.
    if (browserName !== 'firefox') {
      expect(await severeAxeViolations(page)).toEqual([]);
    }

    if (browserName !== 'webkit') {
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      }
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(() => isOnboardingStored(page)).toBe(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test('NF-PLAT-03: iPhone users get the home-screen hint', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'Mobile iPhone', 'iOS only');
    await page.goto('./');

    await expect(page.getByText('Wichtig auf iPhone und iPad')).toBeVisible();
  });
});

test.describe('PWA (NF-OFF-01, NF-PLAT-02)', () => {
  test('manifest is linked and complete', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();

    const response = await request.get(new URL(href ?? '', page.url()).toString());
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as {
      name: string;
      display: string;
      icons: { sizes: string }[];
    };
    expect(manifest.name).toBe('Lernapp');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
  });

  test('app starts offline after the first visit', async ({ page, context, browserName }) => {
    // Playwright supports offline service-worker control reliably only in Chromium.
    test.skip(browserName !== 'chromium', 'Chromium only');
    await openApp(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // The first load is not controlled yet; a reload hands the page to the service worker.
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Start' })).toBeVisible();
    await page.getByRole('link', { name: 'Decks', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible();
    await context.setOffline(false);
  });
});
