import { expect, test, type Page } from '@playwright/test';
import { openApp, severeAxeViolations } from './helpers';

// 1×1 PNG; the app re-encodes it like any photo (F-CARD-08).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

async function showPreview(page: Page): Promise<void> {
  // Phones switch between editor and preview; from 768 px both are visible side by side.
  if (isPhone(page)) {
    await page.getByText('Vorschau', { exact: true }).click();
  }
}

async function createDeckWithCard(page: Page): Promise<void> {
  await page.goto('./#/decks');
  await page.getByRole('button', { name: 'Erstes Deck anlegen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Neues Deck' });
  await dialog.getByLabel('Name').fill('Biologie');
  await dialog.getByRole('button', { name: 'Anlegen' }).click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Biologie/ })
    .click();
  await page.getByRole('main').getByRole('link', { name: 'Erste Karte anlegen' }).click();

  await page.getByRole('textbox', { name: 'Vorderseite (Frage)' }).fill('Was zeigt das Bild?');
  await page.getByTestId('image-input-Vorderseite (Frage)').setInputFiles({
    name: 'zelle.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByRole('textbox', { name: 'Vorderseite (Frage)' })).toHaveValue(
    /!\[Bild\]\(media:[0-9a-f-]{36}\)/,
  );
  await page.getByRole('textbox', { name: 'Rückseite (Antwort)' }).fill('Eine Zelle');
  await page.getByRole('textbox', { name: 'Meine Notiz' }).fill('Merksatz: **Zelle**');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Karten' }).getByRole('link')).toHaveCount(1);
}

async function expectCardWithNoteAndImage(page: Page): Promise<void> {
  await page.goto('./#/decks');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Biologie/ })
    .click();
  await page.getByRole('region', { name: 'Karten' }).getByRole('link').first().click();
  await expect(page.getByRole('textbox', { name: 'Meine Notiz' })).toHaveValue(
    'Merksatz: **Zelle**',
  );
  await showPreview(page);
  const image = page.getByRole('img', { name: 'Bild' });
  await expect(image).toBeVisible();
  expect(await image.getAttribute('src')).toMatch(/^blob:/);
  await expect(page.getByRole('region', { name: 'Vorschau: Meine Notiz' })).toBeVisible();
}

test.describe('notes, images and backup (Phase 4, TESTING.md §4.12)', () => {
  test.beforeEach(async ({ page }) => {
    // Without a share sheet the backup is always a download, on phones too (F-BAK-08 fallback).
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    });
  });

  test('note and image survive save, backup, delete-all and restore', async ({ page }) => {
    await openApp(page, '#/decks');
    await createDeckWithCard(page);
    await expectCardWithNoteAndImage(page);

    // F-DASH-09: cards exist but no backup yet.
    await page.goto('./#/');
    await expect(page.getByRole('region', { name: 'Zeit für ein Backup' })).toBeVisible();

    // F-BAK-01/08: export as download; the date is shown afterwards (F-BAK-09).
    await page.goto('./#/einstellungen');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Backup erstellen' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^lernapp-backup-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/);
    const backupPath = test.info().outputPath('backup.zip');
    await download.saveAs(backupPath);
    await expect(page.getByText('noch nie')).toBeHidden();

    // F-SET-06: delete everything after typing LÖSCHEN.
    await page.getByRole('button', { name: 'Alle Daten löschen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Alle Daten löschen?' });
    await deleteDialog.getByLabel('Gib zur Bestätigung LÖSCHEN ein').fill('LÖSCHEN');
    await deleteDialog.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(deleteDialog).toBeHidden();
    await page.goto('./#/decks');
    await expect(page.getByRole('button', { name: 'Erstes Deck anlegen' })).toBeVisible();

    // F-BAK-02/03: summary, choice of mode, confirmation.
    await page.goto('./#/einstellungen');
    await page.getByTestId('backup-file-input').setInputFiles(backupPath);
    const importDialog = page.getByRole('dialog', { name: 'Backup wiederherstellen?' });
    await expect(importDialog).toContainText('Karten');
    await importDialog.getByRole('radio', { name: /^Ersetzen/ }).check();
    await expect(
      importDialog.getByRole('button', { name: 'Vorher aktuellen Stand sichern' }),
    ).toBeVisible();
    if (test.info().project.name !== 'Desktop Firefox') {
      expect(await severeAxeViolations(page)).toEqual([]);
    }
    await importDialog.getByRole('button', { name: 'Wiederherstellen' }).click();
    await expect(importDialog).toBeHidden();

    await expectCardWithNoteAndImage(page);
  });

  test('F-BAK-04: an invalid file is rejected with a reason and changes nothing', async ({
    page,
  }) => {
    await openApp(page, '#/einstellungen');
    await page.getByTestId('backup-file-input').setInputFiles({
      name: 'kaputt.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('kein zip'),
    });
    // The toast text also goes to a screen-reader live region, so look inside the toast list.
    await expect(
      page.getByRole('region', { name: /Notifications/ }).getByText(/kein ZIP-Archiv/),
    ).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Backup wiederherstellen?' })).toBeHidden();
  });
});
