import { expect, test, type Page } from '@playwright/test';
import { dismissToasts, openApp, severeAxeViolations } from './helpers';

/** Creates a top-level deck from the Decks page. */
async function createDeck(page: Page, name: string): Promise<void> {
  await page.goto('./#/decks');
  await page
    .getByRole('button', { name: /Neues Deck|Erstes Deck anlegen/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Neues Deck' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('button', { name: 'Anlegen' }).click();
  await expect(dialog).toBeHidden();
}

async function createSubdeck(page: Page, parent: string, name: string): Promise<void> {
  await page.goto('./#/decks');
  await page.getByRole('button', { name: `Aktionen für ${parent}` }).click();
  await page.getByRole('button', { name: 'Unterdeck anlegen' }).click();
  const dialog = page.getByRole('dialog', { name: `Neues Unterdeck in „${parent}“` });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('button', { name: 'Anlegen' }).click();
  await expect(dialog).toBeHidden();
}

async function openDeck(page: Page, name: string): Promise<void> {
  await page.goto('./#/decks');
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

async function fillCard(page: Page, front: string, back: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Vorderseite (Frage)' }).fill(front);
  await page.getByRole('textbox', { name: 'Rückseite (Antwort)' }).fill(back);
}

test.describe('decks, cards and search (Phase 3, TESTING.md §4.12)', () => {
  test('create decks and cards, edit, duplicate, move, delete and search', async ({ page }) => {
    await openApp(page, '#/decks');
    await createDeck(page, 'Biologie');
    await createSubdeck(page, 'Biologie', 'Zellen');
    await openDeck(page, 'Zellen');
    await expect(page.getByRole('navigation', { name: 'Pfad' })).toContainText('Biologie');

    // Two cards in a row with "Speichern und nächste" (F-CARD-10); one with a formula.
    await page.getByRole('main').getByRole('link', { name: 'Erste Karte anlegen' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Neue Karte' })).toBeVisible();
    await fillCard(page, 'Was ist das **Mitochondrium**?', 'Kraftwerk der Zelle, $E = mc^2$');
    await page.getByRole('combobox', { name: 'Tags' }).fill('Prüfung');
    await page.getByRole('combobox', { name: 'Tags' }).press('Enter');
    await page.getByRole('button', { name: 'Speichern und nächste' }).click();
    await expect(page.getByRole('textbox', { name: 'Vorderseite (Frage)' })).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Tag Prüfung entfernen' })).toBeVisible();
    await fillCard(page, 'Was ist ein Ribosom?', 'Ort der Proteinsynthese');
    // On desktop the toast sits over the action row and pauses while hovered (Radix), so close it.
    await page
      .getByRole('listitem')
      .filter({ hasText: 'Karte gespeichert. Weiter mit der nächsten.' })
      .getByRole('button', { name: 'Schließen' })
      .click();
    await page.getByRole('button', { name: 'Speichern', exact: true }).click();

    const list = page.getByRole('region', { name: 'Karten' });
    await expect(list.getByRole('link')).toHaveCount(2);
    await expect(page.getByText('0 fällig · 2 neu · 2 gesamt')).toBeVisible();

    // Edit (F-CARD-02); the formula is rendered by KaTeX in the preview.
    await list.getByRole('link', { name: /Mitochondrium/ }).click();
    await expect(page.locator('.katex').first()).toBeAttached();
    await page
      .getByRole('textbox', { name: 'Rückseite (Antwort)' })
      .fill('Kraftwerk der Zelle (ATP)');
    await page.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(list.getByText('Kraftwerk der Zelle (ATP)')).toBeVisible();

    // Duplicate (F-CARD-04) and move (F-CARD-05) via multi-selection.
    await list.getByRole('checkbox', { name: /Ribosom/ }).check();
    await page.getByRole('button', { name: 'Duplizieren' }).click();
    await expect(list.getByRole('link')).toHaveCount(3);
    await dismissToasts(page);
    await list
      .getByRole('checkbox', { name: /Ribosom/ })
      .first()
      .check();
    await page.getByRole('button', { name: 'Verschieben' }).click();
    const moveDialog = page.getByRole('dialog', { name: 'Karte verschieben' });
    await moveDialog.getByLabel('Zieldeck').selectOption({ label: 'Biologie' });
    await moveDialog.getByRole('button', { name: 'Verschieben' }).click();
    await expect(list.getByRole('link')).toHaveCount(2);
    await dismissToasts(page);

    // Delete with confirmation (F-CARD-03).
    await list.getByRole('checkbox', { name: /Ribosom/ }).check();
    await page.getByRole('button', { name: 'Löschen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(list.getByRole('link')).toHaveCount(1);
    await dismissToasts(page);

    // Search ignores umlauts and opens the card (F-SRCH-01/03).
    await page.goto('./#/suche');
    await page.getByLabel('Suchbegriff').fill('mitochondrium prufung');
    await expect(page.getByText('0 Treffer')).toBeVisible();
    await page.getByLabel('Suchbegriff').fill('mitochondrium');
    await expect(page.getByText('1 Treffer')).toBeVisible();
    await page.getByRole('list', { name: 'Suchergebnisse' }).getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Karte bearbeiten' })).toBeVisible();
  });

  test('F-DECK-03/04: move a deck and delete it with its cards after confirmation', async ({
    page,
  }) => {
    await openApp(page, '#/decks');
    await createDeck(page, 'Chemie');
    await createDeck(page, 'Physik');
    await page.getByRole('button', { name: 'Aktionen für Physik' }).click();
    await page.getByRole('button', { name: 'Verschieben' }).click();
    const moveDialog = page.getByRole('dialog', { name: '„Physik“ verschieben' });
    await moveDialog.getByLabel('Neues Elterndeck').selectOption({ label: 'Chemie' });
    await moveDialog.getByRole('button', { name: 'Verschieben' }).click();
    await expect(
      page.getByRole('button', { name: 'Unterdecks von Chemie ausblenden' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Aktionen für Chemie' }).click();
    await page.getByRole('button', { name: 'Löschen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: '„Chemie“ löschen?' });
    await expect(deleteDialog).toContainText('1 Unterdeck und 0 Karten');
    await deleteDialog.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(page.getByText('Noch keine Decks')).toBeVisible();
  });

  test('F-CARD-11 / NF-SEC-04: card content cannot load external images or run scripts', async ({
    page,
  }) => {
    const foreignRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname === 'evil.example') {
        foreignRequests.push(request.url());
      }
    });
    await openApp(page, '#/decks');
    await createDeck(page, 'Sicherheit');
    await openDeck(page, 'Sicherheit');
    await page.getByRole('main').getByRole('link', { name: 'Neue Karte' }).first().click();
    await fillCard(
      page,
      '![x](https://evil.example/pixel.png) <img src="https://evil.example/a.png" onerror="window.pwned=1">',
      '[klick](javascript:window.pwned=1) <script>window.pwned=1</script>',
    );
    // Phones switch between editor and preview; from 768 px both are visible side by side.
    if ((page.viewportSize()?.width ?? 0) < 768) {
      await page.getByText('Vorschau', { exact: true }).click();
    }
    await expect(page.getByText('Externes Bild „x“ wird nicht geladen')).toBeVisible();

    expect(await page.evaluate(() => 'pwned' in window)).toBe(false);
    expect(foreignRequests).toEqual([]);
  });

  for (const theme of ['Hell', 'Dunkel'] as const) {
    test(`NF-A11Y-01: no serious axe violations on the new screens (${theme})`, async ({
      page,
    }) => {
      await openApp(page, '#/einstellungen');
      await page.getByText(theme, { exact: true }).click();
      await createDeck(page, 'Geschichte');
      await openDeck(page, 'Geschichte');
      await page.getByRole('main').getByRole('link', { name: 'Erste Karte anlegen' }).click();
      await fillCard(page, 'Wann war die **Reformation**?', 'Ab 1517, Formel $x^2$');
      await page.getByRole('combobox', { name: 'Tags' }).fill('Neuzeit');
      await page.getByRole('combobox', { name: 'Tags' }).press('Enter');
      expect(await severeAxeViolations(page), `${theme} editor`).toEqual([]);
      await page.getByRole('button', { name: 'Speichern', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Karten' })).toBeVisible();
      expect(await severeAxeViolations(page), `${theme} deck`).toEqual([]);

      await page.goto('./#/decks');
      await expect(page.getByRole('region', { name: 'Deckbaum' })).toBeVisible();
      expect(await severeAxeViolations(page), `${theme} decks`).toEqual([]);

      await page.goto('./#/suche?q=reformation');
      await expect(page.getByText('1 Treffer')).toBeVisible();
      expect(await severeAxeViolations(page), `${theme} search`).toEqual([]);

      await page.goto('./#/tags');
      await expect(page.getByText('Neuzeit')).toBeVisible();
      expect(await severeAxeViolations(page), `${theme} tags`).toEqual([]);
    });
  }
});
