import { expect, test } from '@playwright/test';
import { dismissToasts, ONBOARDING_TITLE, openApp, PNG_PIXEL, readStoredSettings } from './helpers';

/**
 * Core flows 1, 3 and 6 of TESTING.md §4.12 from start to end; flows 2, 4 and 5 have their own
 * specs (decksCards and study, notesBackup, aiImport and sourcePdf).
 */

test('core flow 1: first start, deck, three cards with formula and image, study to the end', async ({
  page,
}) => {
  test.slow();
  await page.goto('./');
  const onboarding = page.getByRole('dialog', { name: ONBOARDING_TITLE });
  await onboarding.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(onboarding).toBeHidden();

  await page.getByRole('link', { name: 'Decks', exact: true }).click();
  await page.getByRole('button', { name: 'Erstes Deck anlegen' }).click();
  const deckDialog = page.getByRole('dialog', { name: 'Neues Deck' });
  await deckDialog.getByLabel('Name').fill('Physik');
  await deckDialog.getByRole('button', { name: 'Anlegen' }).click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Physik/ })
    .click();

  const front = page.getByRole('textbox', { name: 'Vorderseite (Frage)' });
  const back = page.getByRole('textbox', { name: 'Rückseite (Antwort)' });
  await page.getByRole('main').getByRole('link', { name: 'Erste Karte anlegen' }).click();
  await front.fill('Was ist Kraft?');
  await back.fill('Masse mal Beschleunigung');
  await page.getByRole('button', { name: 'Speichern und nächste' }).click();
  await expect(front).toHaveValue('');
  await dismissToasts(page);
  await front.fill('Ruheenergie?');
  await back.fill('$E = mc^2$');
  await page.getByRole('button', { name: 'Speichern und nächste' }).click();
  await expect(front).toHaveValue('');
  await dismissToasts(page);
  await front.fill('Was zeigt das Bild?');
  await page
    .getByTestId('image-input-Vorderseite (Frage)')
    .setInputFiles({ name: 'pendel.png', mimeType: 'image/png', buffer: PNG_PIXEL });
  await expect(front).toHaveValue(/!\[Bild\]\(media:/);
  await back.fill('Ein Pendel');

  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Karten' }).getByRole('link')).toHaveCount(3);

  await page.getByRole('link', { name: 'Start', exact: true }).click();
  await page.getByRole('link', { name: 'Jetzt lernen' }).click();
  const question = page.getByRole('region', { name: 'Vorderseite' });
  const answer = page.getByRole('region', { name: 'Rückseite' });
  for (const [asked, answered] of [
    ['Was ist Kraft?', 'Masse mal Beschleunigung'],
    ['Ruheenergie?', 'E=mc'],
    ['Was zeigt das Bild?', 'Ein Pendel'],
  ] as const) {
    await expect(question).toContainText(asked);
    if (asked === 'Was zeigt das Bild?') {
      await expect(question.getByRole('img', { name: 'Bild' })).toHaveAttribute('src', /^blob:/);
    }
    await page.getByRole('button', { name: 'Antwort zeigen' }).click();
    await expect(answer).toContainText(answered);
    await page
      .getByRole('group', { name: 'Wie gut wusstest du es?' })
      .getByRole('button', { name: /^Einfach/ })
      .click();
  }
  await expect(page.getByRole('region', { name: 'Sitzung beendet' })).toContainText(
    '3 Karten gelernt',
  );
});

test('core flow 3: search combined with filters', async ({ page }) => {
  await openApp(page, '#/decks');
  await page.getByRole('button', { name: 'Erstes Deck anlegen' }).click();
  const deckDialog = page.getByRole('dialog', { name: 'Neues Deck' });
  await deckDialog.getByLabel('Name').fill('Biologie');
  await deckDialog.getByRole('button', { name: 'Anlegen' }).click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Biologie/ })
    .click();
  await page.getByRole('main').getByRole('link', { name: 'Erste Karte anlegen' }).click();
  const front = page.getByRole('textbox', { name: 'Vorderseite (Frage)' });
  await front.fill('Zelle und Zellkern');
  await page.getByRole('textbox', { name: 'Rückseite (Antwort)' }).fill('Steuerzentrale');
  await page.getByRole('button', { name: 'Speichern und nächste' }).click();
  await expect(front).toHaveValue('');
  await dismissToasts(page);
  await front.fill('Zelle und Membran');
  await page.getByRole('textbox', { name: 'Rückseite (Antwort)' }).fill('Hülle');
  await page.getByRole('combobox', { name: 'Tags' }).fill('Klausur');
  await page.getByRole('combobox', { name: 'Tags' }).press('Enter');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Karten' }).getByRole('link')).toHaveCount(2);

  await page.goto('./#/suche');
  await page.getByLabel('Suchbegriff').fill('zelle');
  await expect(page.getByText('2 Treffer')).toBeVisible();
  // The filter lives in the URL, so the box follows a moment after the click.
  await page.getByRole('checkbox', { name: 'Klausur' }).click();
  await expect(page.getByRole('checkbox', { name: 'Klausur' })).toBeChecked();
  await expect(page.getByText('1 Treffer')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Suchergebnisse' })).toContainText('Membran');
  await page.getByLabel('Herkunft').selectOption({ label: 'KI' });
  await expect(page.getByText('Keine Treffer')).toBeVisible();
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).first().click();
  await expect(page.getByText('2 Treffer')).toBeVisible();
});

test('core flow 6: changed settings apply at once and survive a reload', async ({ page }) => {
  await openApp(page, '#/einstellungen');
  await page.getByText('Dunkel', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const limit = page.getByLabel('Neue Karten pro Tag');
  await limit.fill('0');
  await limit.blur();
  await expect.poll(async () => (await readStoredSettings(page))?.newCardsPerDay).toBe(0);

  await page.reload();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(limit).toHaveValue('0');
});
