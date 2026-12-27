import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const ONBOARDING_TITLE = 'Willkommen in der Lernapp';
const ONBOARDING_DONE = 'Los geht’s';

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
