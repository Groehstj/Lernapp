import { expect, test, type Page } from '@playwright/test';
import { createDeckWithCards, openApp, severeAxeViolations } from './helpers';

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

function figure(page: Page, label: string) {
  return page
    .getByRole('region', { name: 'Heute' })
    .getByText(label, { exact: true })
    .locator('..');
}

/** Makes every card of the app difficult: forgotten four times, due only in ten days. */
async function makeCardsDifficult(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lernapp');
        open.onerror = () => {
          reject(new Error('open failed'));
        };
        open.onsuccess = () => {
          const database = open.result;
          const transaction = database.transaction('cardScheduling', 'readwrite');
          const store = transaction.objectStore('cardScheduling');
          const request = store.openCursor();
          request.onsuccess = () => {
            const cursor = request.result;
            if (cursor) {
              cursor.update({
                ...(cursor.value as Record<string, unknown>),
                state: 2,
                lapses: 4,
                difficulty: 7,
                due: Date.now() + 10 * 24 * 60 * 60 * 1000,
              });
              cursor.continue();
            }
          };
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
  );
}

test('F-DASH-01/02: the dashboard counts today and starts a session', async ({ page }) => {
  test.slow();
  await createDeckWithCards(page, ['H2O', 'NaCl']);
  await page.goto('./#/');
  await expect(figure(page, 'Neu')).toContainText('2');
  await expect(page.getByRole('progressbar', { name: 'Tagesziel' })).toHaveAttribute(
    'aria-valuetext',
    '0 von 2 Karten',
  );

  await page.getByRole('link', { name: 'Jetzt lernen' }).click();
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await page
    .getByRole('group', { name: 'Wie gut wusstest du es?' })
    .getByRole('button', { name: /^Gut/ })
    .click();
  await page.getByRole('button', { name: 'Sitzung beenden' }).click();
  await page.getByRole('link', { name: 'Zum Start' }).click();

  await expect(figure(page, 'Gelernt')).toContainText('1');
  await expect(page.getByRole('region', { name: 'Lernserie' })).toContainText('1 Tag in Folge');
  await expect(page.getByRole('region', { name: 'Lernaktivität' })).toContainText(
    '1 Bewertung an 1 Lerntag',
  );
  expect(await severeAxeViolations(page)).toEqual([]);
});

test('F-DASH-03..08: the statistics page has charts with tables and a deck filter', async ({
  page,
  browserName,
}) => {
  await createDeckWithCards(page, ['Fe', 'Cu']);
  await page.goto('./#/');
  await page.getByRole('link', { name: 'Alle Statistiken' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Statistiken' })).toBeVisible();
  const inventory = page.getByRole('region', { name: 'Kartenbestand' });
  await expect(inventory).toContainText('2 Karten nach Lernstand');
  await expect(inventory.locator('.recharts-surface')).toBeVisible();
  await inventory.getByText('Als Tabelle anzeigen').click();
  await expect(inventory.getByRole('row', { name: /Neu/ })).toContainText('2');

  await page.getByLabel('Deck', { exact: true }).selectOption({ label: 'Chemie' });
  await expect(inventory).toContainText('2 Karten nach Lernstand');
  await expect(page.getByRole('region', { name: 'Schwierige Karten' })).toContainText(
    'Keine schwierigen Karten',
  );
  // Same Firefox page crash during axe as in the card editor (TESTING.md, Phase 2 note).
  if (browserName !== 'firefox') {
    expect(await severeAxeViolations(page)).toEqual([]);
  }
});

test('F-DASH-07: difficult cards can be studied before they are due', async ({ page }) => {
  await createDeckWithCards(page, ['Hg']);
  await makeCardsDifficult(page);
  await page.goto('./#/statistiken');
  await page.reload();
  const difficult = page.getByRole('region', { name: 'Schwierige Karten' });
  await expect(difficult).toContainText('Hg');
  await expect(difficult).toContainText('4-mal vergessen');

  await difficult.getByRole('link', { name: 'Diese Karten lernen' }).click();

  await expect(page.getByRole('region', { name: 'Vorderseite' })).toContainText('Hg');
});
