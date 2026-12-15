import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shareOrDownload } from './fileShare';

const file = new File(['x'], 'lernapp-backup.zip', { type: 'application/zip' });
let linkClick: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  // jsdom implements neither object URLs nor navigation for downloads.
  URL.createObjectURL = vi.fn(() => 'blob:test');
  URL.revokeObjectURL = vi.fn();
  linkClick = vi.fn<() => void>();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(linkClick);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function shareNavigator(share: () => Promise<void>) {
  return { canShare: () => true, share: vi.fn(share) };
}

describe('F-BAK-08: share sheet with download fallback', () => {
  it('uses the share sheet when it accepts the file', async () => {
    const nav = shareNavigator(() => Promise.resolve());
    expect(await shareOrDownload(file, 'Backup', nav, true)).toBe('shared');
    expect(nav.share).toHaveBeenCalledOnce();
  });

  it('reports a closed share sheet as cancelled, not as an error', async () => {
    const nav = shareNavigator(() => Promise.reject(new DOMException('closed', 'AbortError')));
    expect(await shareOrDownload(file, 'Backup', nav, true)).toBe('cancelled');
  });

  it('downloads instead when Android refuses to share (installed app, expired tap)', async () => {
    const nav = shareNavigator(() =>
      Promise.reject(new DOMException('Must be handling a user gesture', 'NotAllowedError')),
    );
    expect(await shareOrDownload(file, 'Backup', nav, true)).toBe('downloaded');
    expect(linkClick).toHaveBeenCalledOnce();
  });

  it('downloads on devices without a share sheet', async () => {
    const nav = shareNavigator(() => Promise.resolve());
    expect(await shareOrDownload(file, 'Backup', nav, false)).toBe('downloaded');
    expect(nav.share).not.toHaveBeenCalled();
  });
});
