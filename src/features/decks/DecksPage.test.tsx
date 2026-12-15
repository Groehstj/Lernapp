import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../data/db';
import { deckRepository } from '../../data/repositories/deckRepository';
import { flashcardRepository } from '../../data/repositories/flashcardRepository';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { DecksPage } from './DecksPage';

beforeEach(async () => {
  await Promise.all([db.decks.clear(), db.flashcards.clear(), db.cardScheduling.clear()]);
});

function renderPage() {
  const router = createMemoryRouter([{ path: '*', element: <DecksPage /> }]);
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
}

describe('DecksPage', () => {
  it('shows an empty state that creates the first deck (F-DECK-01)', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: de.decks.createFirst }));
    const dialog = screen.getByRole('dialog', { name: de.decks.form.createTitle });
    await user.type(within(dialog).getByLabelText(de.decks.form.name), 'Biologie');
    await user.click(within(dialog).getByRole('button', { name: de.decks.form.create }));

    expect(await screen.findByRole('link', { name: /Biologie/ })).toBeVisible();
    expect(screen.getByText(de.decks.counts(0, 0, 0))).toBeVisible();
  });

  it('F-DECK-06: shows the duplicate-name error inside the dialog', async () => {
    await deckRepository.create({ name: 'Bio' }, null, 1);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: de.decks.newDeck }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(de.decks.form.name), 'BIO');
    await user.click(within(dialog).getByRole('button', { name: de.decks.form.create }));

    expect(await within(dialog).findByText(de.validation.deckNameTaken)).toBeVisible();
  });

  it('F-DECK-02/05: shows subdecks with counters that include them and can collapse', async () => {
    const parent = await deckRepository.create({ name: 'Bio' }, null, 1);
    const child = await deckRepository.create({ name: 'Zellen' }, parent.id, 1);
    await flashcardRepository.create(
      { deckId: child.id, front: 'F', back: 'B', tagNames: [] },
      Date.now(),
    );
    const user = userEvent.setup();
    renderPage();

    const parentLink = await screen.findByRole('link', { name: /Bio/ });
    await waitFor(() => {
      expect(parentLink).toHaveTextContent(de.decks.counts(0, 1, 1));
    });
    expect(screen.getByRole('link', { name: /Zellen/ })).toBeVisible();

    await user.click(screen.getByRole('button', { name: de.decks.collapse('Bio') }));
    expect(screen.queryByRole('link', { name: /Zellen/ })).not.toBeInTheDocument();
  });

  it('F-DECK-02: creates a subdeck from the deck actions', async () => {
    await deckRepository.create({ name: 'Bio' }, null, 1);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: de.decks.actionsFor('Bio') }));
    await user.click(screen.getByRole('button', { name: de.decks.actions.newSubdeck }));
    const dialog = screen.getByRole('dialog', { name: de.decks.form.createSubdeckTitle('Bio') });
    await user.type(within(dialog).getByLabelText(de.decks.form.name), 'Genetik');
    await user.click(within(dialog).getByRole('button', { name: de.decks.form.create }));

    await waitFor(async () => {
      const decks = await db.decks.toArray();
      expect(decks.find((deck) => deck.name === 'Genetik')?.parentId).toBe(
        decks.find((deck) => deck.name === 'Bio')?.id,
      );
    });
  });

  it('F-DECK-03: the move dialog does not offer the deck itself or its subdecks', async () => {
    const parent = await deckRepository.create({ name: 'Bio' }, null, 1);
    await deckRepository.create({ name: 'Zellen' }, parent.id, 1);
    await deckRepository.create({ name: 'Chemie' }, null, 1);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: de.decks.actionsFor('Bio') }));
    await user.click(screen.getByRole('button', { name: de.decks.actions.move }));
    const select = screen.getByLabelText(de.decks.move.target);
    const options = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent);

    expect(options).toEqual([de.decks.form.topLevel, 'Chemie']);
    await user.selectOptions(select, 'Chemie');
    await user.click(screen.getByRole('button', { name: de.decks.move.submit }));
    await waitFor(async () => {
      expect((await db.decks.get(parent.id))?.parentId).not.toBeNull();
    });
  });

  it('F-DECK-04: deleting asks for confirmation and names subdecks and cards', async () => {
    const parent = await deckRepository.create({ name: 'Bio' }, null, 1);
    const child = await deckRepository.create({ name: 'Zellen' }, parent.id, 1);
    await flashcardRepository.create({ deckId: child.id, front: 'F', back: 'B', tagNames: [] }, 1);
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: de.decks.actionsFor('Bio') }));
    await user.click(screen.getByRole('button', { name: de.decks.actions.delete }));
    const dialog = screen.getByRole('dialog', { name: de.decks.remove.title('Bio') });
    expect(await within(dialog).findByText(de.decks.remove.description(1, 1))).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: de.decks.remove.confirm }));

    await waitFor(async () => {
      expect(await db.decks.count()).toBe(0);
    });
    expect(await db.flashcards.count()).toBe(0);
  });
});
