import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import {
  createDeckWithCards,
  expectNoSevereAxeViolationsExceptFirefox,
  openApp,
  recordForeignRequests,
} from './helpers';

const fixture = (name: string) =>
  fileURLToPath(new URL(`../fixtures/ai-import/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

async function createPrompt(page: Page) {
  await page.goto('./#/ki-karten');
  await page.getByLabel('Dokumenttitel').fill('Datenbanksysteme – Skript');
  await page.getByLabel('Seiten oder Kapitel').fill('31-58');
  await page.getByRole('button', { name: 'Prompt erstellen' }).click();
  await expect(page.getByRole('heading', { name: '1. Prompt kopieren' })).toBeVisible();
}

async function readAnswerFile(page: Page, name: string) {
  await page.getByTestId('ai-response-file').setInputFiles(fixture(name));
}

test('F-AI-01..10: prompt, answer, preview and accept without any foreign request', async ({
  page,
  browserName,
}) => {
  test.slow();
  const foreign = recordForeignRequests(page);
  await createDeckWithCards(page, ['H2O']);
  await createPrompt(page);
  await expect(page.getByLabel('Prompt für Claude')).toHaveValue(/"format": "lernapp-cards"/);
  await expect(page.getByRole('link', { name: 'claude.ai öffnen' })).toHaveAttribute(
    'target',
    '_blank',
  );

  // F-AI-10: the open import survives a reload (phones end apps in the background).
  await page.reload();
  await expect(page.getByRole('heading', { name: '3. Antwort einfügen' })).toBeVisible();
  await readAnswerFile(page, 'missing-source.json');

  const review = page.getByRole('region', { name: 'Vorschläge prüfen' });
  await expect(review).toContainText('1 von 2 ausgewählt · 1 auffällig');
  await expect(review).toContainText('Seite oder Zitat fehlt');
  await review.getByLabel('Zieldeck').selectOption({ label: 'Chemie' });
  await expectNoSevereAxeViolationsExceptFirefox(page, browserName);

  await review.getByRole('button', { name: '1 Karte übernehmen' }).click();
  await page
    .getByRole('dialog', { name: 'Karten übernehmen?' })
    .getByRole('button', { name: '1 Karte übernehmen' })
    .click();

  await expect(page.getByRole('heading', { name: 'Import abgeschlossen' })).toBeVisible();
  await page.getByRole('link', { name: 'Deck öffnen' }).click();
  const cards = page.getByRole('region', { name: 'Karten' });
  await expect(cards.getByRole('link')).toHaveCount(2);
  await expect(cards).toContainText('Was besagt die zweite Normalform (2NF)?');
  expect(foreign).toEqual([]);
});

test('F-AI-04: an unreadable answer is explained next to the field', async ({ page }) => {
  await createPrompt(page);
  await page.getByLabel('Antwort von Claude').fill('Entschuldigung, das PDF fehlt.');
  await page.getByRole('button', { name: 'Antwort einlesen' }).click();

  await expect(page.getByLabel('Antwort von Claude')).toHaveAccessibleDescription(
    /kein Kartenformat/,
  );
  await expect(page.getByRole('region', { name: 'Vorschläge prüfen' })).toHaveCount(0);
});

test('F-AI-10: open imports can be continued or discarded', async ({ page }) => {
  await createPrompt(page);
  await page.goto('./#/ki-karten');
  const open = page.getByRole('region', { name: 'Offene Importe' });
  await expect(open).toContainText('Datenbanksysteme – Skript · 31-58');
  await open.getByRole('link', { name: 'Fortsetzen' }).click();

  await page.getByRole('button', { name: 'Verwerfen' }).click();
  await page
    .getByRole('dialog', { name: 'Import verwerfen?' })
    .getByRole('button', { name: 'Verwerfen' })
    .click();

  await expect(page.getByRole('region', { name: 'Offene Importe' })).toContainText(
    'Keine offenen Importe.',
  );
});

test('F-AI-09/13: AI cards show their source when studied; next section is prefilled', async ({
  page,
}) => {
  await createDeckWithCards(page, []);
  await createPrompt(page);
  await readAnswerFile(page, 'valid.json');
  const review = page.getByRole('region', { name: 'Vorschläge prüfen' });
  await review.getByLabel('Zieldeck').selectOption({ label: 'Chemie' });
  await review.getByRole('button', { name: '3 Karten übernehmen' }).click();
  await page
    .getByRole('dialog', { name: 'Karten übernehmen?' })
    .getByRole('button', { name: '3 Karten übernehmen' })
    .click();

  await page.getByRole('link', { name: 'Nächsten Abschnitt erstellen' }).click();
  await expect(page.getByLabel('Seiten oder Kapitel')).toHaveValue('59-86');
  await expect(page.getByLabel('Dokumenttitel')).toHaveValue('Datenbanksysteme – Skript');

  await page.goto('./#/lernen');
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  const source = page.getByRole('region', { name: 'Quelle' });
  await expect(source).toContainText('KI-erstellt');
  await expect(source).toContainText('Datenbanksysteme – Skript · S. 37 · Normalformen');
});
