import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../../data/db';
import { settingsRepository } from '../../data/repositories/settingsRepository';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { SettingsPage } from './SettingsPage';

const texts = de.settings;

beforeEach(async () => {
  await db.settings.clear();
  await settingsRepository.ensure(Date.now());
});

function renderPage() {
  render(
    <ToastProvider>
      <SettingsPage />
    </ToastProvider>,
  );
}

describe('SettingsPage', () => {
  it('shows all settings groups', () => {
    renderPage();

    for (const title of [
      texts.appearance.title,
      texts.study.title,
      texts.aiCards.title,
      texts.backup.title,
      texts.about.title,
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeVisible();
    }
  });

  it('F-SET-01: "Wie System" is the default and choosing "Dunkel" is saved', async () => {
    renderPage();

    const system = await screen.findByRole('radio', { name: texts.appearance.system });
    await waitFor(() => {
      expect(system).toBeChecked();
    });

    await userEvent.click(screen.getByRole('radio', { name: texts.appearance.dark }));

    await waitFor(async () => {
      expect((await settingsRepository.get())?.theme).toBe('dark');
    });
    // The live query re-renders after the write, so the UI follows asynchronously.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: texts.appearance.dark })).toBeChecked();
    });
  });

  it('reports when persistent storage is not supported (jsdom has no StorageManager)', async () => {
    renderPage();

    expect(await screen.findByText(texts.backup.persistence.unsupported)).toBeVisible();
  });
});
