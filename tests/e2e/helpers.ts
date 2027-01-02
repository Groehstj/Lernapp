import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const ONBOARDING_TITLE = 'Willkommen in der Lernapp';
const ONBOARDING_DONE = 'Los geht’s';

/** 1×1 PNG; the app re-encodes it like any photo (F-CARD-08). */
export const PNG_PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Opens the app at a hash route and finishes the first-start dialog of a fresh context. */
export async function openApp(page: Page, hash = ''): Promise<void> {
  await page.goto(`./${hash}`);
  const onboarding = page.getByRole('dialog', { name: ONBOARDING_TITLE });
  await onboarding.getByRole('button', { name: ONBOARDING_DONE }).click();
  await expect(onboarding).toBeHidden();
  await expect.poll(() => isOnboardingStored(page)).toBe(true);
}

/** Reads the settings record straight from IndexedDB, so a reload cannot race a pending write. */
export function readStoredSettings(page: Page): Promise<Record<string, unknown> | undefined> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown> | undefined>((resolve) => {
        const open = indexedDB.open('lernapp');
        open.onerror = () => {
          resolve(undefined);
        };
        open.onsuccess = () => {
          const database = open.result;
          const request = database.transaction('settings').objectStore('settings').get('app');
          request.onsuccess = () => {
            database.close();
            resolve(request.result as Record<string, unknown> | undefined);
          };
          request.onerror = () => {
            database.close();
            resolve(undefined);
          };
        };
      }),
  );
}

export async function isOnboardingStored(page: Page): Promise<boolean> {
  return (await readStoredSettings(page))?.onboardingDone === true;
}

/** Serious and critical axe violations; the acceptance criterion allows none (ROADMAP Phase 2). */
export async function severeAxeViolations(page: Page): Promise<string[]> {
  // Buttons fade their colours (150 ms), also into the hover state of whatever lands under the
  // last tap; measured halfway, contrast looks worse than it is. Only final states count.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
}

export const MAIN_AREAS = ['Start', 'Decks', 'KI-Karten', 'Einstellungen'] as const;

/**
 * Closes open toasts. On phones they sit above the bottom navigation and may cover content;
 * Radix pauses their timer while the pointer rests on them, so a click attempt keeps them open.
 */
export async function dismissToasts(page: Page): Promise<void> {
  const closeButtons = page
    .getByRole('region', { name: /Notifications/ })
    .getByRole('button', { name: 'Schließen' });
  while ((await closeButtons.count()) > 0) {
    await closeButtons.first().click();
  }
}

/** Creates the deck "Chemie" with one card per front through the UI. */
export async function createDeckWithCards(page: Page, fronts: string[]): Promise<void> {
  await page.goto('./#/decks');
  await page.getByRole('button', { name: 'Erstes Deck anlegen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Neues Deck' });
  await dialog.getByLabel('Name').fill('Chemie');
  await dialog.getByRole('button', { name: 'Anlegen' }).click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Chemie/ })
    .click();
  for (const [index, front] of fronts.entries()) {
    const name = index === 0 ? 'Erste Karte anlegen' : 'Neue Karte';
    await page.getByRole('main').getByRole('link', { name, exact: true }).first().click();
    await page.getByRole('textbox', { name: 'Vorderseite (Frage)' }).fill(front);
    await page.getByRole('textbox', { name: 'Rückseite (Antwort)' }).fill(`Antwort ${front}`);
    await page.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Karten' }).getByRole('link')).toHaveCount(
      index + 1,
    );
  }
}

/**
 * axe scan for pages where Playwright's Firefox crashes the page during the scan (CI since
 * 2026-12-15: open dialogs, the editor with its history, the dashboard). Chromium and WebKit
 * scan them, so Firefox still covers the behaviour of the test, just not the scan.
 */
export async function expectNoSevereAxeViolationsExceptFirefox(
  page: Page,
  browserName: string,
): Promise<void> {
  if (browserName !== 'firefox') {
    expect(await severeAxeViolations(page)).toEqual([]);
  }
}

/**
 * NF-SEC-02 / NF-OFF-01: collects every request to a host other than the local test server.
 * Register before the steps; the returned array fills while the test runs.
 */
export function recordForeignRequests(page: Page): string[] {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    const isInlineData = url.protocol === 'data:' || url.protocol === 'blob:';
    if (url.hostname !== 'localhost' && !isInlineData) {
      foreign.push(request.url());
    }
  });
  return foreign;
}
