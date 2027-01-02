import { expect, test, type Page } from '@playwright/test';
import { openApp } from '../e2e/helpers';
import { buildLargeBackup, MEASURED_DECK, RARE_WORD } from './largeLibrary';

/**
 * Limits of NF-PERF-02/03 for the whole path: database, calculation and rendering. They hold on a
 * development machine; the phone itself is part of the device checklist (ROADMAP Phase 10).
 */
const LIMITS_MS = {
  dashboard: 2_000,
  decks: 1_000,
  search: 300,
  nextCard: 100,
};
const RUNS = 5;

/** Desktop shows the deck tree with its counters in the sidebar, the phone layout does not. */
const LAYOUTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 412, height: 915 },
] as const;

async function restore(page: Page): Promise<void> {
  await page.goto('./#/einstellungen');
  await page.getByTestId('backup-file-input').setInputFiles({
    name: 'gross.zip',
    mimeType: 'application/zip',
    buffer: buildLargeBackup(Date.now()),
  });
  const dialog = page.getByRole('dialog', { name: 'Backup wiederherstellen?' });
  await dialog.getByRole('radio', { name: /^Ersetzen/ }).check();
  await dialog.getByRole('button', { name: 'Wiederherstellen' }).click();
  await expect(dialog).toBeHidden({ timeout: 120_000 });
}

/** Median of several runs: a single one is at the mercy of whatever the machine does meanwhile. */
async function median(label: string, run: () => Promise<number>): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    times.push(await run());
  }
  const result = times.toSorted((a, b) => a - b)[Math.floor(RUNS / 2)] ?? Infinity;
  process.stdout.write(`${label}: ${String(result)} ms (${times.join(', ')})\n`);
  return result;
}

async function timed(action: () => Promise<void>): Promise<number> {
  const started = Date.now();
  await action();
  return Date.now() - started;
}

/**
 * Time from the triggering input or click until the element shows other content, taken inside the
 * page, so Playwright's own polling and actionability checks are not counted.
 */
async function measureChange(page: Page, selector: string, action: () => Promise<void>) {
  await page.evaluate((target) => {
    const read = () => document.querySelector(target)?.textContent ?? '';
    const before = read();
    const elapsed = new Promise<number>((resolve, reject) => {
      let started = 0;
      setTimeout(() => {
        reject(new Error(`${target} did not change`));
      }, 10_000);
      const start = () => {
        started = performance.now();
      };
      addEventListener('click', start, { capture: true, once: true });
      addEventListener('input', start, { capture: true, once: true });
      const observer = new MutationObserver(() => {
        const now = read();
        if (started > 0 && now !== '' && now !== before) {
          observer.disconnect();
          resolve(Math.round(performance.now() - started));
        }
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    Object.assign(window, { perfElapsed: elapsed });
  }, selector);
  await action();
  return page.evaluate(() => (window as unknown as { perfElapsed: Promise<number> }).perfElapsed);
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('region', { name: 'Lernserie' })).toContainText('in Folge');
}

test('NF-PERF-01..03: 10 000 cards and 100 000 reviews stay fluent', async ({ page }) => {
  await openApp(page);
  await restore(page);

  for (const { name, width, height } of LAYOUTS) {
    await page.setViewportSize({ width, height });

    const dashboard = await median(`${name} dashboard after reload`, () =>
      timed(() => openDashboard(page)),
    );

    const decks = await median(`${name} deck list`, async () => {
      await page.goto('./#/');
      await expect(page.getByRole('region', { name: 'Lernserie' })).toContainText('in Folge');
      return timed(async () => {
        await page.getByRole('link', { name: 'Decks', exact: true }).first().click();
        // The link name continues with the counts, e.g. "Thema 1 223 fällig · …".
        await expect(
          page.getByRole('main').getByRole('link', { name: new RegExp(`^${MEASURED_DECK} \\d`) }),
        ).toBeVisible();
      });
    });

    await page.goto('./#/suche');
    const query = page.getByLabel('Suchbegriff');
    const hits = page.getByRole('list', { name: 'Suchergebnisse' }).getByRole('link');
    const search = await median(`${name} search`, async () => {
      await query.fill('erklarung');
      // More hits than the measured query has, so its list is really a different one.
      await expect(hits.nth(10)).toBeVisible();
      const elapsed = await measureChange(page, '[aria-label="Suchergebnisse"]', () =>
        query.fill(RARE_WORD.toLowerCase()),
      );
      await expect(hits).toHaveCount(5);
      return elapsed;
    });

    await page.goto('./#/lernen');
    const nextCard = await median(`${name} next card after rating`, async () => {
      await page.getByRole('button', { name: 'Antwort zeigen' }).click();
      const good = page
        .getByRole('group', { name: 'Wie gut wusstest du es?' })
        .getByRole('button', { name: /^Gut/ });
      await expect(good).toBeEnabled();
      return measureChange(page, '[aria-label="Vorderseite"]', () => good.click());
    });

    expect.soft(dashboard, `${name} dashboard`).toBeLessThan(LIMITS_MS.dashboard);
    expect.soft(decks, `${name} decks`).toBeLessThan(LIMITS_MS.decks);
    expect.soft(search, `${name} search`).toBeLessThan(LIMITS_MS.search);
    expect.soft(nextCard, `${name} next card`).toBeLessThan(LIMITS_MS.nextCard);
  }
});
