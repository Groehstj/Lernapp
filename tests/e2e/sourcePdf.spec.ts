import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import {
  createDeckWithCards,
  expectNoSevereAxeViolationsExceptFirefox,
  openApp,
  recordForeignRequests,
} from './helpers';

const fixture = (path: string) => fileURLToPath(new URL(`../fixtures/${path}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

/** An import of text.pdf's answer, reviewed and with the deck "Chemie" chosen. */
async function reviewImport(page: Page) {
  await createDeckWithCards(page, []);
  await page.goto('./#/ki-karten');
  await page.getByLabel('Dokumenttitel').fill('Datenbanksysteme – Skript');
  await page.getByRole('button', { name: 'Prompt erstellen' }).click();
  await page
    .getByTestId('ai-response-file')
    .setInputFiles(fixture('ai-import/text-pdf-answer.json'));
  const review = page.getByRole('region', { name: 'Vorschläge prüfen' });
  await review.getByLabel('Zieldeck').selectOption({ label: 'Chemie' });
  return review;
}

test('F-AI-11: the source PDF is analysed locally and checks quotes and pages', async ({
  page,
  browserName,
}) => {
  test.slow();
  const foreign = recordForeignRequests(page);
  const review = await reviewImport(page);
  await expect(review).toContainText('3 von 3 ausgewählt');

  const step = page.getByRole('region', { name: '4. Quell-PDF (optional)' });
  await page.getByTestId('source-pdf-file').setInputFiles(fixture('pdf/text.pdf'));

  await expect(step).toContainText('Datenbanksysteme – Skript · 2 Seiten');
  await expect(step).toContainText('1 von 3 Zitaten im PDF gefunden.');
  await expect(review).toContainText('Zitat nicht im Dokument gefunden');
  await expect(review).toContainText('Seite liegt außerhalb des Dokuments');
  await expect(review).toContainText('1 von 3 ausgewählt');
  await expect(review).toContainText('Zitat im PDF gefunden');
  await expectNoSevereAxeViolationsExceptFirefox(page, browserName);

  await review.getByRole('button', { name: '1 Karte übernehmen' }).click();
  await page
    .getByRole('dialog', { name: 'Karten übernehmen?' })
    .getByRole('button', { name: '1 Karte übernehmen' })
    .click();
  await page.goto('./#/lernen');
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await expect(page.getByRole('region', { name: 'Quelle' })).toContainText('Zitat im PDF gefunden');
  expect(foreign).toEqual([]);
});

test('F-AI-11: a password-protected PDF is rejected with a hint', async ({ page }) => {
  await reviewImport(page);

  await page.getByTestId('source-pdf-file').setInputFiles(fixture('pdf/encrypted.pdf'));

  await expect(page.getByRole('alert')).toContainText('mit einem Passwort geschützt');
});

test('F-AI-12: the document list shows the cards of a PDF; deleting the file keeps them', async ({
  page,
}) => {
  const review = await reviewImport(page);
  await page.getByTestId('source-pdf-file').setInputFiles(fixture('pdf/text.pdf'));
  await expect(review).toContainText('1 von 3 ausgewählt');
  await review.getByRole('button', { name: '1 Karte übernehmen' }).click();
  await page
    .getByRole('dialog', { name: 'Karten übernehmen?' })
    .getByRole('button', { name: '1 Karte übernehmen' })
    .click();

  await page.goto('./#/ki-karten');
  const list = page.getByRole('region', { name: 'Hinterlegte Quell-PDFs' });
  await list.getByRole('link', { name: 'Datenbanksysteme – Skript Öffnen' }).click();
  const cards = page.getByRole('region', { name: 'Karten aus diesem PDF' });
  await expect(cards.getByRole('link')).toHaveText([
    'Wann ist eine Relation in der ersten Normalform?',
  ]);

  await page.getByRole('button', { name: 'PDF-Datei löschen' }).click();
  await page
    .getByRole('dialog', { name: 'PDF-Datei löschen?' })
    .getByRole('button', { name: 'PDF-Datei löschen' })
    .click();

  await expect(page.getByText('gelöscht – die Seitentexte bleiben')).toBeVisible();
  await expect(cards.getByRole('link')).toHaveCount(1);
});
