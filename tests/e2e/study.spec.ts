import { expect, test, type Page } from '@playwright/test';
import { openApp, readStoredSettings, severeAxeViolations } from './helpers';

async function createDeckWithCards(page: Page, fronts: string[]): Promise<void> {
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

const front = (page: Page) => page.getByRole('region', { name: 'Vorderseite' });

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('F-STUDY-01..10: studies a deck, edits a note, undoes and finishes with a summary', async ({
  page,
}) => {
  // A whole session with three axe scans; WebKit needs more than the default 30 s.
  test.slow();
  await createDeckWithCards(page, ['H2O', 'NaCl']);
  await page.getByRole('main').getByRole('link', { name: 'Lernen', exact: true }).click();

  await expect(front(page)).toContainText('H2O');
  expect(await severeAxeViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await expect(page.getByRole('region', { name: 'Rückseite' })).toContainText('Antwort H2O');

  // F-NOTE-03: note directly in the session
  await page.getByRole('button', { name: 'Notiz hinzufügen' }).click();
  await page.getByRole('textbox', { name: 'Meine Notiz' }).fill('Wasser');
  await page.getByRole('button', { name: 'Notiz speichern' }).click();
  await expect(page.getByRole('region', { name: 'Meine Notiz' })).toContainText('Wasser');

  // F-STUDY-04: buttons show the interval
  const ratings = page.getByRole('group', { name: 'Wie gut wusstest du es?' });
  await expect(
    ratings.getByRole('button', { name: /^Gut\s*, nächstes Intervall \d/ }),
  ).toBeVisible();
  expect(await severeAxeViolations(page)).toEqual([]);
  await ratings.getByRole('button', { name: /^Einfach/ }).click();
  await expect(front(page)).toContainText('NaCl');

  // F-STUDY-09: undo brings the first card back
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(front(page)).toContainText('H2O');

  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await ratings.getByRole('button', { name: /^Einfach/ }).click();
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await ratings.getByRole('button', { name: /^Einfach/ }).click();

  const summary = page.getByRole('region', { name: 'Sitzung beendet' });
  await expect(summary).toContainText('2 Karten gelernt');
  await expect(page.getByRole('progressbar', { name: 'Tagesziel' })).toBeVisible();
  expect(await severeAxeViolations(page)).toEqual([]);
  await summary.getByRole('link', { name: 'Zum Start' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('F-STUDY-09: a slip on the last card can be undone from the summary', async ({ page }) => {
  await createDeckWithCards(page, ['Zn']);
  await page.goto('./#/lernen');
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await page
    .getByRole('group', { name: 'Wie gut wusstest du es?' })
    .getByRole('button', { name: /^Einfach/ })
    .click();
  const summary = page.getByRole('region', { name: 'Sitzung beendet' });
  await expect(summary).toContainText('1 Karte gelernt');

  await summary.getByRole('button', { name: 'Letzte Bewertung rückgängig' }).click();

  await expect(front(page)).toContainText('Zn');
  await expect(page.getByRole('region', { name: 'Noch offen' })).toContainText('Neu 1');
});

test('F-STUDY-11: can be studied with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard control is a desktop feature');
  await createDeckWithCards(page, ['Fe']);
  await page.goto('./#/lernen');

  await expect(front(page)).toContainText('Fe');
  // Holding the key repeats it; that must only reveal, never rate as well.
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await expect(page.getByRole('region', { name: 'Rückseite' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Noch offen' })).toContainText('Neu 1');

  // Nothing to undo yet: the answer stays open and no success message appears.
  await page.keyboard.press('Control+z');
  await expect(page.getByRole('region', { name: 'Rückseite' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: /Notifications/ }).getByText(/rückgängig gemacht/),
  ).toHaveCount(0);

  await page.keyboard.press('1');
  await expect(page.getByRole('region', { name: 'Noch offen' })).toContainText('Lernend 1');
  await page.keyboard.press('Control+z');
  await expect(
    page.getByRole('region', { name: /Notifications/ }).getByText(/rückgängig gemacht/),
  ).toBeVisible();
  await page.keyboard.press('Space');
  await page.keyboard.press('4');
  await expect(page.getByRole('region', { name: 'Sitzung beendet' })).toContainText(
    '1 Karte gelernt',
  );
});

test('F-STUDY-12: returns to the same card after editing it', async ({ page }) => {
  await createDeckWithCards(page, ['Au', 'Ag']);
  await page.goto('./#/lernen');
  await expect(front(page)).toContainText('Au');
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await page
    .getByRole('group', { name: 'Wie gut wusstest du es?' })
    .getByRole('button', { name: /^Einfach/ })
    .click();
  await expect(front(page)).toContainText('Ag');

  await page.getByRole('link', { name: 'Karte bearbeiten' }).click();
  await page.getByRole('textbox', { name: 'Vorderseite (Frage)' }).fill('Ag (Silber)');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();

  await expect(front(page)).toContainText('Ag (Silber)');
  await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeEnabled();
});

test('F-HIST-02, F-CARD-13: shows the history and resets the progress', async ({
  page,
  browserName,
}) => {
  await createDeckWithCards(page, ['Cu']);
  await page.goto('./#/lernen');
  await page.getByRole('button', { name: 'Antwort zeigen' }).click();
  await page
    .getByRole('group', { name: 'Wie gut wusstest du es?' })
    .getByRole('button', { name: /^Einfach/ })
    .click();
  await expect(page.getByRole('region', { name: 'Sitzung beendet' })).toBeVisible();

  await page.goto('./#/decks');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Chemie/ })
    .click();
  await page.getByRole('region', { name: 'Karten' }).getByRole('link').first().click();
  const history = page.getByRole('region', { name: 'Lernhistorie' });
  await expect(history.getByRole('row')).toHaveCount(2);
  await expect(history.getByRole('cell', { name: 'Einfach' })).toBeVisible();
  // Playwright's Firefox crashes the page while axe scans the editor with its history (CI,
  // 2026-12-16), like the dialog scan in designSystem.spec.ts; Chromium and WebKit scan it.
  if (browserName !== 'firefox') {
    expect(await severeAxeViolations(page)).toEqual([]);
  }

  await history.getByRole('button', { name: 'Lernfortschritt zurücksetzen' }).click();
  await page
    .getByRole('dialog', { name: 'Lernfortschritt zurücksetzen?' })
    .getByRole('button', { name: 'Zurücksetzen' })
    .click();
  await expect(
    page.getByRole('region', { name: /Notifications/ }).getByText('Lernfortschritt zurückgesetzt.'),
  ).toBeVisible();
  // The history stays; the card is new again and can be studied today.
  await expect(history.getByRole('row')).toHaveCount(2);
  await page.goto('./#/lernen');
  await expect(front(page)).toContainText('Cu');
});

test('F-SET-02: study settings are accessible', async ({ page }) => {
  await page.goto('./#/einstellungen');
  const group = page.getByRole('region', { name: 'Lernen' });
  await expect(group.getByLabel('Neue Karten pro Tag')).toHaveValue('20');
  await expect(group.getByRole('slider', { name: 'Gewünschte Behaltensquote' })).toHaveValue('90');

  // F-GOAL-03: text that is not a whole number must not silently reset the goal.
  const goal = group.getByLabel('Tagesziel (Karten pro Tag)');
  await goal.fill('12');
  await goal.blur();
  await expect.poll(async () => (await readStoredSettings(page))?.dailyGoal).toBe(12);
  await goal.pressSequentially('e');
  await goal.blur();
  await expect(group.getByText(/1 bis 9\.999 ein oder lass das Feld leer/)).toBeVisible();
  await page.reload();
  const goalField = () =>
    page.getByRole('region', { name: 'Lernen' }).getByLabel('Tagesziel (Karten pro Tag)');
  await expect(goalField()).toHaveValue('12');

  // Erasing the invalid text clears the error and resets the goal to the default.
  await goalField().pressSequentially('e');
  await goalField().blur();
  await goalField().fill('');
  await goalField().blur();
  await expect(page.getByText(/1 bis 9\.999 ein oder lass das Feld leer/)).toBeHidden();
  await expect.poll(async () => (await readStoredSettings(page))?.dailyGoal).toBeNull();
  await page.reload();
  await expect(goalField()).toHaveValue('');
  expect(await severeAxeViolations(page)).toEqual([]);
});
