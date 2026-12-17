import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { db } from '../../../data/db';
import { createDeckRepository } from '../../../data/repositories/deckRepository';
import { createFlashcardRepository } from '../../../data/repositories/flashcardRepository';
import { noteRepository } from '../../../data/repositories/noteRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import { de } from '../../../shared/i18n/de';
import { ToastProvider } from '../../../shared/ui';
import { StudyNote } from './StudyNote';

const texts = de.study.note;
let cardId: string;

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  const deck = await createDeckRepository(db).create({ name: 'Bio' }, null, 1);
  const card = await createFlashcardRepository(db).create(
    { deckId: deck.id, front: 'F', back: 'B', tagNames: [] },
    1,
  );
  cardId = card.id;
});

function Harness() {
  const [editing, setEditing] = useState(false);
  return <StudyNote cardId={cardId} editing={editing} onEditingChange={setEditing} />;
}

function renderNote() {
  render(
    <ToastProvider>
      <Harness />
    </ToastProvider>,
  );
}

describe('F-NOTE-03: StudyNote in the study session', () => {
  it('adds, changes and deletes the note without touching the learning state', async () => {
    const schedulingBefore = await studyRepository.getScheduling(cardId);
    renderNote();

    await userEvent.click(await screen.findByRole('button', { name: texts.add }));
    const field = screen.getByRole('textbox', { name: de.notes.title });
    expect(field).toHaveFocus();
    await userEvent.type(field, 'Eselsbrücke');
    await userEvent.click(screen.getByRole('button', { name: texts.save }));
    // Wait for the read view first: right after the click the text may still sit in the
    // textarea, which then leaves the document.
    await screen.findByRole('button', { name: texts.edit });
    expect(screen.getByText('Eselsbrücke')).toBeVisible();
    expect((await noteRepository.getByCard(cardId))?.content).toBe('Eselsbrücke');

    await userEvent.click(await screen.findByRole('button', { name: texts.edit }));
    await userEvent.clear(screen.getByRole('textbox', { name: de.notes.title }));
    await userEvent.type(screen.getByRole('textbox', { name: de.notes.title }), 'Neu');
    await userEvent.click(screen.getByRole('button', { name: texts.save }));
    await waitFor(async () => {
      expect((await noteRepository.getByCard(cardId))?.content).toBe('Neu');
    });

    await userEvent.click(await screen.findByRole('button', { name: texts.edit }));
    await userEvent.clear(screen.getByRole('textbox', { name: de.notes.title }));
    await userEvent.click(screen.getByRole('button', { name: texts.save }));
    expect(await screen.findByRole('button', { name: texts.add })).toBeVisible();
    expect(await noteRepository.getByCard(cardId)).toBeUndefined();

    expect(await studyRepository.getScheduling(cardId)).toEqual(schedulingBefore);
  });

  it('Escape cancels editing without saving', async () => {
    renderNote();
    await userEvent.click(await screen.findByRole('button', { name: texts.add }));
    await userEvent.type(screen.getByRole('textbox', { name: de.notes.title }), 'Weg{Escape}');

    expect(await screen.findByRole('button', { name: texts.add })).toBeVisible();
    expect(await noteRepository.getByCard(cardId)).toBeUndefined();
  });
});
