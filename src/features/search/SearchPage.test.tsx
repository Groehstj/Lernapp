import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { PATHS, searchInDeckPath } from '../../app/paths';
import { db } from '../../data/db';
import { deckRepository } from '../../data/repositories/deckRepository';
import { flashcardRepository } from '../../data/repositories/flashcardRepository';
import type { Deck } from '../../data/schemas';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { SearchPage } from './SearchPage';

const texts = de.search;
let bio: Deck;
let cells: Deck;

beforeEach(async () => {
  await Promise.all([
    db.decks.clear(),
    db.flashcards.clear(),
    db.cardScheduling.clear(),
    db.tags.clear(),
  ]);
  bio = await deckRepository.create({ name: 'Bio' }, null, 1);
  cells = await deckRepository.create({ name: 'Zellen' }, bio.id, 1);
  const chem = await deckRepository.create({ name: 'Chemie' }, null, 1);
  const create = (deckId: string, front: string, back: string, tagNames: string[] = []) =>
    flashcardRepository.create({ deckId, front, back, tagNames }, 1);
  await create(cells.id, 'Was macht das **Mitochondrium**?', 'Energie über ATP', ['Prüfung']);
  await create(bio.id, 'Was ist eine Zelle?', 'Kleinste Einheit');
  await create(chem.id, 'Was ist ATP?', 'Adenosintriphosphat', ['Prüfung']);
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: PATHS.search, element: <SearchPage /> },
      { path: PATHS.card, element: <p>Karteneditor</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
  return router;
}

function resultList() {
  return screen.getByRole('list', { name: texts.results });
}

describe('SearchPage', () => {
  it('explains the search before anything is entered', async () => {
    renderAt(PATHS.search);

    expect(await screen.findByText(texts.hintTitle)).toBeVisible();
  });

  it('F-SRCH-01/03: finds cards regardless of accents and marks the match', async () => {
    const user = userEvent.setup();
    renderAt(PATHS.search);

    await user.type(await screen.findByLabelText(texts.label), 'uber');

    expect(await screen.findByText(texts.resultCount(1))).toBeVisible();
    const mark = within(resultList()).getByText('über');
    expect(mark.tagName).toBe('MARK');
    expect(within(resultList()).getByText('Bio › Zellen')).toBeVisible();
  });

  it('F-SRCH-02: the deck filter from the URL includes subdecks and combines with tags', async () => {
    const user = userEvent.setup();
    renderAt(searchInDeckPath(bio.id));

    expect(await screen.findByText(texts.resultCount(2))).toBeVisible();

    await user.click(screen.getByRole('checkbox', { name: 'Prüfung' }));
    expect(await screen.findByText(texts.resultCount(1))).toBeVisible();

    await user.click(screen.getByRole('button', { name: texts.resetFilters }));
    await waitFor(() => {
      expect(screen.getByText(texts.hintTitle)).toBeVisible();
    });
  });

  it('F-SRCH-02: filters by learning status and origin', async () => {
    const user = userEvent.setup();
    renderAt(PATHS.search);

    await user.selectOptions(await screen.findByLabelText(texts.status), de.cards.list.status.new);
    expect(await screen.findByText(texts.resultCount(3))).toBeVisible();

    await user.selectOptions(screen.getByLabelText(texts.origin), texts.origins.ai);
    expect(await screen.findByText(texts.noResultsTitle)).toBeVisible();
  });

  it('F-SRCH-03: tapping a hit opens the card', async () => {
    const user = userEvent.setup();
    const router = renderAt(`${PATHS.search}?q=atp`);

    await screen.findByText(texts.resultCount(2));
    await user.click(within(resultList()).getAllByRole('link')[0] as HTMLElement);

    expect(router.state.location.pathname).toMatch(/^\/karten\//);
  });
});
