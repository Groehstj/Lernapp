import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { db } from '../../../data/db';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { de } from '../../../shared/i18n/de';
import { ToastProvider } from '../../../shared/ui';
import { BackupReminderBanner } from './BackupReminderBanner';
import { BackupSettings } from './BackupSettings';

const texts = de.backup;
const DAY = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.decks.clear(), db.flashcards.clear()]);
  await db.cardScheduling.clear();
  await settingsRepository.ensure(Date.now());
});

async function addCard() {
  const deck = await deckRepository.create({ name: 'Bio' }, null, Date.now());
  await flashcardRepository.create(
    { deckId: deck.id, front: 'F', back: 'B', tagNames: [] },
    Date.now(),
  );
}

describe('BackupSettings', () => {
  it('F-BAK-09: shows that no backup exists yet', async () => {
    render(
      <ToastProvider>
        <BackupSettings />
      </ToastProvider>,
    );
    expect(await screen.findByText(texts.never)).toBeVisible();
  });

  it('F-BAK-05: the reminder interval is saved', async () => {
    render(
      <ToastProvider>
        <BackupSettings />
      </ToastProvider>,
    );
    const select = await screen.findByLabelText(texts.reminderLabel);
    await waitFor(() => {
      expect(select).toBeEnabled();
    });
    await userEvent.selectOptions(select, '14');

    await waitFor(async () => {
      expect((await settingsRepository.get())?.backupReminderDays).toBe(14);
    });
  });

  it('F-SET-06: deleting all data needs the typed word LÖSCHEN', async () => {
    await addCard();
    render(
      <ToastProvider>
        <BackupSettings />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: texts.deleteAll.button }));
    const confirm = screen.getByRole('button', { name: texts.deleteAll.confirm });
    expect(confirm).toBeDisabled();

    await userEvent.type(screen.getByLabelText(texts.deleteAll.confirmLabel), 'löschen');
    expect(confirm).toBeDisabled();
    await userEvent.clear(screen.getByLabelText(texts.deleteAll.confirmLabel));
    await userEvent.type(screen.getByLabelText(texts.deleteAll.confirmLabel), 'LÖSCHEN');
    await userEvent.click(confirm);

    await waitFor(async () => {
      expect(await db.flashcards.count()).toBe(0);
    });
    expect(await db.decks.count()).toBe(0);
  });
});

describe('BackupReminderBanner (F-DASH-09)', () => {
  function renderBanner() {
    render(
      <MemoryRouter>
        <BackupReminderBanner />
      </MemoryRouter>,
    );
  }

  it('asks for a first backup once cards exist', async () => {
    await addCard();
    renderBanner();
    expect(await screen.findByText(texts.reminder.neverText)).toBeVisible();
  });

  it('reports the age of an overdue backup and stays hidden after a fresh one', async () => {
    await addCard();
    await settingsRepository.update({ lastBackupAt: Date.now() - 9 * DAY }, Date.now());
    renderBanner();
    expect(await screen.findByText(texts.reminder.dueText(9))).toBeVisible();

    await settingsRepository.update({ lastBackupAt: Date.now() }, Date.now());
    await waitFor(() => {
      expect(screen.queryByText(texts.reminder.title)).toBeNull();
    });
  });
});
