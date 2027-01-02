import { act, renderHook, waitFor } from '@testing-library/react';
import { db } from '../../../data/db';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { ToastProvider } from '../../../shared/ui';
import { useBackupExport, useBackupReminder, useDeckExport, useStorageUsage } from './useBackup';

const DAY = 24 * 60 * 60 * 1000;

const downloads: string[] = [];

/** Touch device whose share sheet answers with the given function. */
function offerShareSheet(share: (data: ShareData) => Promise<void>) {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('navigator', { canShare: () => true, share });
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  await settingsRepository.ensure(Date.now());
  downloads.length = 0;
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function lastBackupAt() {
  return (await settingsRepository.get())?.lastBackupAt;
}

describe('useBackupExport', () => {
  it('F-BAK-01: downloads the backup directly and records the date', async () => {
    const { result } = renderHook(() => useBackupExport(), { wrapper: ToastProvider });

    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.exportBackup();
    });

    expect(outcome).toBe('done');
    expect(downloads).toEqual([expect.stringMatching(/^lernapp-backup-.*\.zip$/)]);
    expect(await lastBackupAt()).toEqual(expect.any(Number));
    expect(result.current.busy).toBe(false);
  });

  it('F-BAK-08: with a share sheet the file waits for the second tap', async () => {
    const shared: string[] = [];
    offerShareSheet((data) => {
      shared.push(...(data.files ?? []).map((file) => file.name));
      return Promise.resolve();
    });
    const { result } = renderHook(() => useBackupExport(), { wrapper: ToastProvider });

    await act(async () => {
      expect(await result.current.exportBackup()).toBe('ready');
    });
    expect(result.current.readyFile).not.toBeNull();
    expect(await lastBackupAt()).toBeNull();

    await act(() => result.current.shareReadyFile());

    expect(shared).toHaveLength(1);
    expect(downloads).toEqual([]);
    expect(result.current.readyFile).toBeNull();
    expect(await lastBackupAt()).toEqual(expect.any(Number));
  });

  it('F-BAK-08: a closed share sheet does not count as a backup', async () => {
    offerShareSheet(() => Promise.reject(new DOMException('closed', 'AbortError')));
    const { result } = renderHook(() => useBackupExport(), { wrapper: ToastProvider });

    await act(async () => {
      await result.current.exportBackup();
    });
    await act(() => result.current.shareReadyFile());

    expect(downloads).toEqual([]);
    expect(await lastBackupAt()).toBeNull();
  });

  it('F-BAK-08: dismissing the ready file hands nothing over', async () => {
    offerShareSheet(() => Promise.resolve());
    const { result } = renderHook(() => useBackupExport(), { wrapper: ToastProvider });
    await act(async () => {
      await result.current.exportBackup();
    });

    act(() => {
      result.current.dismissReadyFile();
    });

    expect(result.current.readyFile).toBeNull();
    expect(await lastBackupAt()).toBeNull();
  });
});

describe('useDeckExport', () => {
  it('F-BAK-06: downloads the deck without touching the backup date', async () => {
    const deck = await deckRepository.create({ name: 'Chemie' }, null, Date.now());
    const { result } = renderHook(() => useDeckExport(), { wrapper: ToastProvider });

    await act(async () => {
      expect(await result.current.exportDeck(deck.id, true)).toBe('done');
    });

    expect(downloads).toEqual([expect.stringMatching(/^lernapp-deck-chemie-.*\.zip$/)]);
    expect(await lastBackupAt()).toBeNull();
  });
});

describe('useBackupReminder', () => {
  it('F-BAK-05: appears with the first card and goes away after a backup', async () => {
    const { result } = renderHook(() => useBackupReminder());
    await waitFor(() => {
      expect(result.current).toBeNull();
    });

    const deck = await deckRepository.create({ name: 'Bio' }, null, Date.now());
    await flashcardRepository.create(
      { deckId: deck.id, front: 'F', back: 'B', tagNames: [] },
      Date.now(),
    );
    await waitFor(() => {
      expect(result.current).toEqual({ kind: 'never' });
    });

    await settingsRepository.update({ lastBackupAt: Date.now() - 40.5 * DAY }, Date.now());
    await waitFor(() => {
      expect(result.current).toEqual({ kind: 'due', days: 40 });
    });

    await settingsRepository.update({ lastBackupAt: Date.now() }, Date.now());
    await waitFor(() => {
      expect(result.current).toBeNull();
    });
  });
});

describe('useStorageUsage', () => {
  it('F-BAK-09: reports the usage, and null when reading it fails', async () => {
    vi.stubGlobal('navigator', {
      storage: { estimate: () => Promise.resolve({ usage: 5, quota: 10 }) },
    });
    const known = renderHook(() => useStorageUsage());
    await waitFor(() => {
      expect(known.result.current).toEqual({ usedBytes: 5, quotaBytes: 10 });
    });

    vi.stubGlobal('navigator', {
      storage: { estimate: () => Promise.reject(new Error('blocked')) },
    });
    const unknown = renderHook(() => useStorageUsage());
    await waitFor(() => {
      expect(unknown.result.current).toBeNull();
    });
  });
});
