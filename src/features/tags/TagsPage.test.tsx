import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../data/db';
import { deckRepository } from '../../data/repositories/deckRepository';
import { flashcardRepository } from '../../data/repositories/flashcardRepository';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { TagsPage } from './TagsPage';

const texts = de.tags.page;

beforeEach(async () => {
  await Promise.all([db.decks.clear(), db.flashcards.clear(), db.tags.clear()]);
  const deck = await deckRepository.create({ name: 'Bio' }, null, 1);
  await flashcardRepository.create(
    { deckId: deck.id, front: 'F', back: 'B', tagNames: ['Alt', 'Ziel'] },
    1,
  );
});

function renderPage() {
  render(
    <ToastProvider>
      <TagsPage />
    </ToastProvider>,
  );
}

async function openAction(user: ReturnType<typeof userEvent.setup>, tag: string, label: string) {
  await user.click(await screen.findByRole('button', { name: texts.actionsFor(tag) }));
  await user.click(screen.getByRole('button', { name: label }));
}

describe('TagsPage (F-TAG-03)', () => {
  it('lists tags with their usage', async () => {
    renderPage();

    expect(await screen.findByText('Alt')).toBeVisible();
    expect(screen.getAllByText(texts.usage(1))).toHaveLength(2);
  });

  it('renames a tag and reports a name clash inline', async () => {
    const user = userEvent.setup();
    renderPage();

    await openAction(user, 'Alt', texts.rename);
    const input = screen.getByLabelText(texts.name);
    await user.clear(input);
    await user.type(input, 'ziel{Enter}');
    expect(await screen.findByText(de.validation.tagNameTaken)).toBeVisible();

    await user.clear(input);
    await user.type(input, 'Neu{Enter}');
    expect(await screen.findByText('Neu')).toBeVisible();
  });

  it('merges a tag into another one', async () => {
    const user = userEvent.setup();
    renderPage();

    await openAction(user, 'Alt', texts.merge);
    const dialog = screen.getByRole('dialog', { name: texts.mergeTitle('Alt') });
    await user.click(within(dialog).getByRole('button', { name: texts.mergeSubmit }));

    await waitFor(async () => {
      expect((await db.tags.toArray()).map((tag) => tag.name)).toEqual(['Ziel']);
    });
  });

  it('deletes a tag after confirmation, the card stays', async () => {
    const user = userEvent.setup();
    renderPage();

    await openAction(user, 'Alt', texts.delete);
    const dialog = screen.getByRole('dialog', { name: texts.deleteTitle('Alt') });
    expect(within(dialog).getByText(texts.deleteDescription(1))).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: texts.deleteConfirm }));

    await waitFor(async () => {
      expect(await db.tags.count()).toBe(1);
    });
    expect(await db.flashcards.count()).toBe(1);
  });
});
