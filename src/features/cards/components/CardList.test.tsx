import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../data/db';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import type { Deck } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { ToastProvider } from '../../../shared/ui';
import { useDeckCards } from '../hooks/useCards';
import { CardList } from './CardList';

const texts = de.cards.list;
let deck: Deck;
let other: Deck;

beforeEach(async () => {
  await Promise.all([db.decks.clear(), db.flashcards.clear(), db.cardScheduling.clear()]);
  deck = await deckRepository.create({ name: 'Bio' }, null, 1);
  other = await deckRepository.create({ name: 'Chemie' }, null, 1);
  for (const [index, front] of ['Beta', 'Alpha', 'Gamma'].entries()) {
    await flashcardRepository.create(
      { deckId: deck.id, front, back: `Antwort ${front}`, tagNames: [] },
      1000 + index,
    );
  }
});

function LiveList() {
  const items = useDeckCards(deck.id);
  return items ? <CardList items={items} decks={[deck, other]} deckId={deck.id} /> : null;
}

function renderList() {
  const router = createMemoryRouter([{ path: '*', element: <LiveList /> }]);
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
}

function rowTitles(): string[] {
  return screen.getAllByRole('link').map((link) => link.querySelector('span')?.textContent ?? '');
}

describe('CardList', () => {
  it('F-CARD-12: sorts by creation (newest first) or alphabetically and shows the status', async () => {
    const user = userEvent.setup();
    renderList();

    await screen.findByText('Alpha');
    expect(rowTitles()).toEqual(['Gamma', 'Alpha', 'Beta']);
    expect(screen.getAllByText(texts.status.new)).toHaveLength(3);

    await user.selectOptions(screen.getByLabelText(texts.sort), texts.sortOrders.alphabetical);
    expect(rowTitles()).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('F-CARD-05: moves the selected cards to another deck', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(await screen.findByRole('checkbox', { name: texts.select('Alpha') }));
    await user.click(screen.getByRole('checkbox', { name: texts.select('Beta') }));
    expect(screen.getByText(texts.selectedCount(2))).toBeVisible();
    await user.click(screen.getByRole('button', { name: texts.move }));
    const dialog = screen.getByRole('dialog', { name: de.cards.move.title(2) });
    await user.selectOptions(within(dialog).getByLabelText(de.cards.move.target), 'Chemie');
    await user.click(within(dialog).getByRole('button', { name: de.cards.move.submit }));

    await waitFor(async () => {
      expect(await db.flashcards.where('deckId').equals(other.id).count()).toBe(2);
    });
    await waitFor(() => {
      expect(rowTitles()).toEqual(['Gamma']);
    });
  });

  it('F-CARD-04: duplicates the selected cards', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(await screen.findByRole('checkbox', { name: texts.selectAll }));
    await user.click(screen.getByRole('button', { name: texts.duplicate }));

    await waitFor(async () => {
      expect(await db.flashcards.count()).toBe(6);
    });
  });

  it('F-CARD-03: deletes several cards only after confirmation', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(await screen.findByRole('checkbox', { name: texts.selectAll }));
    await user.click(screen.getByRole('button', { name: texts.delete }));
    const dialog = screen.getByRole('dialog', { name: de.cards.remove.title(3) });
    await user.click(within(dialog).getByRole('button', { name: de.ui.cancel }));
    expect(await db.flashcards.count()).toBe(3);

    await user.click(screen.getByRole('button', { name: texts.delete }));
    await user.click(screen.getByRole('button', { name: de.cards.remove.confirm }));
    await waitFor(async () => {
      expect(await db.flashcards.count()).toBe(0);
    });
  });
});
