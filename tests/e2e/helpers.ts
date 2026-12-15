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
}

/** Serious and critical axe violations; the acceptance criterion allows none (ROADMAP Phase 2). */
export async function severeAxeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
}

export const MAIN_AREAS = ['Start', 'Decks', 'KI-Karten', 'Einstellungen'] as const;
