import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { cardPath, newCardPath, PATHS } from '../../app/paths';
import { db } from '../../data/db';
import { deckRepository } from '../../data/repositories/deckRepository';
import { flashcardRepository } from '../../data/repositories/flashcardRepository';
import type { Deck } from '../../data/schemas';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { CardEditorPage } from './CardEditorPage';

const texts = de.cards.editor;
let deck: Deck;

beforeEach(async () => {
  await Promise.all([
    db.decks.clear(),
    db.flashcards.clear(),
    db.cardScheduling.clear(),
    db.tags.clear(),
  ]);
  deck = await deckRepository.create({ name: 'Bio' }, null, 1);
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: PATHS.newCard, element: <CardEditorPage /> },
      { path: PATHS.card, element: <CardEditorPage /> },
      { path: '*', element: <p>andere Seite</p> },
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

async function typeCard(user: ReturnType<typeof userEvent.setup>, front: string, back: string) {
  await user.type(await screen.findByLabelText(texts.front), front);
  await user.type(screen.getByLabelText(texts.back), back);
}

describe('CardEditorPage', () => {
  it('F-CARD-01: front and back are required', async () => {
    const user = userEvent.setup();
    renderAt(newCardPath(deck.id));

    await user.click(await screen.findByRole('button', { name: texts.save }));

    expect(screen.getByText(de.validation.frontRequired)).toBeVisible();
    expect(screen.getByText(de.validation.backRequired)).toBeVisible();
    expect(await db.flashcards.count()).toBe(0);
  });

  it('F-CARD-10: "Speichern und nächste" clears the sides and keeps deck and tags', async () => {
    const user = userEvent.setup();
    renderAt(newCardPath(deck.id));

    await typeCard(user, 'Frage 1', 'Antwort 1');
    await user.type(screen.getByRole('combobox', { name: de.pages.tags.title }), 'Zelle{Enter}');
    await user.click(screen.getByRole('button', { name: texts.saveAndNext }));

    await waitFor(() => {
      expect(screen.getByLabelText(texts.front)).toHaveValue('');
    });
    expect(screen.getByLabelText(texts.back)).toHaveValue('');
    expect(screen.getByLabelText(texts.front)).toHaveFocus();
    expect(screen.getByLabelText(texts.deck)).toHaveValue(deck.id);
    expect(screen.getByRole('button', { name: de.tags.input.remove('Zelle') })).toBeVisible();

    await typeCard(user, 'Frage 2', 'Antwort 2');
    await user.click(screen.getByRole('button', { name: texts.saveAndNext }));

    await waitFor(async () => {
      expect(await db.flashcards.count()).toBe(2);
    });
    const cards = await db.flashcards.toArray();
    expect(cards.every((card) => card.deckId === deck.id && card.tagIds.length === 1)).toBe(true);
    expect(await db.tags.count()).toBe(1);
  });

  it('F-CARD-09: toolbar formats the text and the preview renders it', async () => {
    const user = userEvent.setup();
    renderAt(newCardPath(deck.id));

    const front = await screen.findByLabelText(texts.front);
    await user.click(front);
    const toolbar = screen.getByRole('toolbar', { name: de.cards.toolbar.label(texts.front) });
    await user.click(within(toolbar).getByRole('button', { name: de.cards.toolbar.bold }));

    expect(front).toHaveValue('**Text**');
    const preview = screen.getByRole('region', { name: `${texts.preview}: ${texts.front}` });
    expect(within(preview).getByText('Text').tagName).toBe('STRONG');
  });

  it('F-TAG-01: suggests existing tags and adds one with the keyboard', async () => {
    await flashcardRepository.create(
      { deckId: deck.id, front: 'a', back: 'b', tagNames: ['Prüfung', 'Zellbiologie'] },
      1,
    );
    const user = userEvent.setup();
    renderAt(newCardPath(deck.id));

    const input = await screen.findByRole('combobox', { name: de.pages.tags.title });
    await user.type(input, 'pruf');
    const listbox = screen.getByRole('listbox');
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Prüfung']);
    await user.keyboard('{ArrowDown}{Enter}');

    expect(screen.getByRole('button', { name: de.tags.input.remove('Prüfung') })).toBeVisible();
    expect(input).toHaveValue('');
  });

  it('F-CARD-02: editing saves the content and leaves the learning state alone', async () => {
    const card = await flashcardRepository.create(
      { deckId: deck.id, front: 'Alt', back: 'B', tagNames: [] },
      1,
    );
    await db.cardScheduling.update(card.id, { state: 2, reps: 3 });
    const user = userEvent.setup();
    const router = renderAt(cardPath(card.id));

    const front = await screen.findByLabelText(texts.front);
    await waitFor(() => {
      expect(front).toHaveValue('Alt');
    });
    await user.clear(front);
    await user.type(front, 'Neu');
    await user.click(screen.getByRole('button', { name: texts.save }));

    await waitFor(async () => {
      expect((await db.flashcards.get(card.id))?.front).toBe('Neu');
    });
    expect(await db.cardScheduling.get(card.id)).toMatchObject({ state: 2, reps: 3 });
    expect(router.state.location.pathname).toBe(`/decks/${deck.id}`);
  });

  it('F-CARD-03: deleting from the editor asks for confirmation', async () => {
    const card = await flashcardRepository.create(
      { deckId: deck.id, front: 'Weg', back: 'B', tagNames: [] },
      1,
    );
    const user = userEvent.setup();
    renderAt(cardPath(card.id));

    await user.click(await screen.findByRole('button', { name: texts.delete }));
    const dialog = screen.getByRole('dialog', { name: de.cards.remove.title(1) });
    await user.click(within(dialog).getByRole('button', { name: de.cards.remove.confirm }));

    await waitFor(async () => {
      expect(await db.flashcards.count()).toBe(0);
    });
  });

  it('shows a not-found state for unknown cards', async () => {
    renderAt(cardPath('0b6f6c1e-3c1a-4c6e-9a43-2f1d3c4b5a61'));

    expect(await screen.findByText(texts.notFoundTitle)).toBeVisible();
  });
});
