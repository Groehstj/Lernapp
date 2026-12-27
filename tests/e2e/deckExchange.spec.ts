import { expect, test } from '@playwright/test';
import {
  createDeckWithCards,
  expectNoSevereAxeViolationsExceptFirefox,
  openApp,
  recordForeignRequests,
} from './helpers';

test.beforeEach(async ({ page }) => {
  // Without a share sheet the file is always a download, on phones too (F-BAK-08 fallback).
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });
  await openApp(page);
});

test('F-BAK-06/07: a deck is exported and imported again as a new deck and merged', async ({
  page,
  browserName,
}) => {
  test.slow();
  const foreign = recordForeignRequests(page);
  await createDeckWithCards(page, ['Was ist ein Atom?', 'Was ist ein Molekül?']);

  await page.goto('./#/decks');
  await page.getByRole('button', { name: 'Aktionen für Chemie' }).click();
  await page.getByRole('button', { name: 'Exportieren' }).click();
  const exportDialog = page.getByRole('dialog', { name: '„Chemie“ exportieren' });
  await expect(
    exportDialog.getByRole('switch', { name: 'Lernfortschritt einschließen' }),
  ).toBeChecked();
  await expectNoSevereAxeViolationsExceptFirefox(page, browserName);
  const downloadPromise = page.waitForEvent('download');
  await exportDialog.getByRole('button', { name: 'Exportieren' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^lernapp-deck-chemie-\d{4}-\d{2}-\d{2}\.zip$/);
  const deckPath = test.info().outputPath('deck.zip');
  await download.saveAs(deckPath);
  await expect(exportDialog).toBeHidden();

  // As a new deck: a copy next to the original.
  await page.goto('./#/einstellungen');
  await page.getByTestId('backup-file-input').setInputFiles(deckPath);
  const importDialog = page.getByRole('dialog', { name: 'Deck importieren?' });
  await expect(importDialog).toContainText('Chemie');
  await expect(importDialog.getByRole('radio', { name: /^Als neues Deck/ })).toBeChecked();
  await expect(importDialog.getByRole('radio', { name: /^Ersetzen/ })).toHaveCount(0);
  await expectNoSevereAxeViolationsExceptFirefox(page, browserName);
  await importDialog.getByRole('button', { name: 'Importieren' }).click();
  await expect(importDialog).toBeHidden();

  await page.goto('./#/decks');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: /^Chemie \(2\)/ })).toBeVisible();

  // Merging the same file again adds nothing.
  await page.goto('./#/einstellungen');
  await page.getByTestId('backup-file-input').setInputFiles(deckPath);
  await importDialog.getByRole('radio', { name: /^Zusammenführen/ }).check();
  await importDialog.getByRole('button', { name: 'Importieren' }).click();
  await expect(importDialog).toBeHidden();
  await page.goto('./#/decks');
  await expect(main.getByRole('link', { name: /^Chemie/ })).toHaveCount(2);

  await main.getByRole('link', { name: /^Chemie \(2\)/ }).click();
  await expect(page.getByRole('region', { name: 'Karten' }).getByRole('link')).toHaveCount(2);
  expect(foreign).toEqual([]);
});
