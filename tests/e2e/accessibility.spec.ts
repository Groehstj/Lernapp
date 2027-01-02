import { expect, test, type Page } from '@playwright/test';
import { createDeckWithCards, expectNoSevereAxeViolationsExceptFirefox, openApp } from './helpers';

/** NF-A11Y-01..05 across every screen with content (ROADMAP Phase 10, TESTING.md §4.11). */

const MIN_TOUCH_TARGET_PX = 44;

/** Every screen, filled: a deck with two cards, its editor, a search hit and a study session. */
async function seedAndListScreens(page: Page): Promise<string[]> {
  await openApp(page);
  await createDeckWithCards(page, ['Was ist **Wasser**? $H_2O$', 'NaCl']);
  const deck = new URL(page.url()).hash;
  await page.getByRole('region', { name: 'Karten' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Karte bearbeiten' })).toBeVisible();
  const card = new URL(page.url()).hash;
  return [
    '#/',
    '#/decks',
    deck,
    `${deck}/neue-karte`,
    card,
    '#/tags',
    '#/ki-karten',
    '#/suche?q=wasser',
    '#/statistiken',
    '#/einstellungen',
    '#/lernen',
  ];
}

async function openScreen(page: Page, hash: string): Promise<void> {
  await page.goto(`./${hash}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Pages load on demand and then read IndexedDB; only the finished screen counts.
  await expect(page.getByRole('main').getByText(/^(Wird geladen|Lernsitzung wird)/)).toHaveCount(0);
  if (hash === '#/lernen') {
    await page.getByRole('button', { name: 'Antwort zeigen' }).click();
    await expect(page.getByRole('region', { name: 'Rückseite' })).toBeVisible();
  }
}

/** Visible controls below 44 × 44 px; links inside running text are exempt (WCAG 2.5.5). */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const selector =
      'a[href], button, select, textarea, summary, input:not([type=hidden]):not([type=file])';
    return [...document.querySelectorAll<HTMLElement>(selector)].flatMap((element) => {
      const inText =
        element.tagName === 'A' &&
        getComputedStyle(element).display === 'inline' &&
        element.closest('p, li, .markdown-body') !== null;
      if (inText || element.closest('[aria-hidden=true]') || !element.checkVisibility()) {
        return [];
      }
      // A checkbox or radio is operated through its whole label.
      const isChoice = element.matches('input[type=checkbox], input[type=radio]');
      const target = (isChoice && element.closest('label')) || element;
      const { width, height } = target.getBoundingClientRect();
      // The skip link is 1 px until it is focused.
      if (width <= 1 || height <= 1) {
        return [];
      }
      const name = element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 40);
      return Math.round(width) >= min && Math.round(height) >= min
        ? []
        : [`${element.tagName} "${name}" ${width.toFixed(0)}×${height.toFixed(0)}`];
    });
  }, MIN_TOUCH_TARGET_PX);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NF-A11Y-01: no serious axe violations on any filled screen (${colorScheme})`, async ({
    page,
    browserName,
  }) => {
    test.slow();
    await page.emulateMedia({ colorScheme });
    for (const hash of await seedAndListScreens(page)) {
      await test.step(hash, async () => {
        await openScreen(page, hash);
        await expectNoSevereAxeViolationsExceptFirefox(page, browserName);
      });
    }
  });
}

test('NF-A11Y-04: every control on every screen is at least 44 × 44 px', async ({ page }) => {
  test.slow();
  for (const hash of await seedAndListScreens(page)) {
    await openScreen(page, hash);
    expect.soft(await smallTargets(page), hash).toEqual([]);
  }
});

test('NF-A11Y-05: at 200 % font size nothing is cut off and dialogs stay operable', async ({
  page,
}) => {
  test.slow();
  const screens = await seedAndListScreens(page);
  for (const hash of screens) {
    await openScreen(page, hash);
    // The layout is rem-based, so this is what a doubled system font size does.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect.soft(overflow, `horizontal overflow on ${hash}`).toBeLessThanOrEqual(0);
  }

  await page.goto('./#/einstellungen');
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Alle Daten löschen?' });
  const box = await dialog.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? Infinity)).toBeLessThanOrEqual(height);
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(dialog).toBeHidden();
});

test('NF-A11Y-05: "reduce motion" switches transitions and animations off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page, '#/einstellungen');
  await expect(page.getByRole('switch').first()).toBeVisible();

  const longest = await page.evaluate(() =>
    Math.max(
      ...[...document.querySelectorAll('*')].flatMap((element) => {
        const style = getComputedStyle(element);
        return `${style.transitionDuration},${style.animationDuration}`.split(',').map(parseFloat);
      }),
    ),
  );
  expect(longest).toBeLessThan(0.001);
});

test('NF-A11Y-02: a dialog keeps the focus inside and gives it back on closing', async ({
  page,
  browserName,
}) => {
  await openApp(page, '#/einstellungen');
  const trigger = page.getByRole('button', { name: 'Alle Daten löschen' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Alle Daten löschen?' });
  await expect(dialog).toBeVisible();

  // WebKit only tabs to buttons with the "Press Tab to highlight each item" option.
  if (browserName !== 'webkit') {
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('NF-A11Y-02: after a dialog opened from a menu the focus is back at the menu button', async ({
  page,
}) => {
  await openApp(page);
  await createDeckWithCards(page, []);
  await page.goto('./#/decks');
  const menu = page.getByRole('button', { name: 'Aktionen für Chemie' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  const dialog = page.getByRole('dialog', { name: '„Chemie“ löschen?' });
  await expect(dialog).toBeVisible();

  // The dialog takes over from the closing menu within milliseconds; only a script is fast enough
  // to press Escape before it listens.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 500 });
  }).toPass();
  await expect(menu).toBeFocused();
});
