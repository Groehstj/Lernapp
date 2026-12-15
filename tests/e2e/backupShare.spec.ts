import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test.describe('F-BAK-08: share sheet on phones', () => {
  test('a packed backup opens the share sheet with a second tap', async ({ page }) => {
    test.skip(
      !test.info().project.use.hasTouch,
      'the share sheet is only offered on touch devices',
    );
    // Simulated share sheet that, like Android, accepts only a call during a tap.
    await page.addInitScript(() => {
      const shared: string[] = [];
      Object.assign(window, { sharedFiles: shared });
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (data: ShareData) => {
          if (!navigator.userActivation.isActive) {
            return Promise.reject(new DOMException('no gesture', 'NotAllowedError'));
          }
          shared.push(...(data.files ?? []).map((file) => file.name));
          return Promise.resolve();
        },
      });
    });
    await openApp(page, '#/einstellungen');

    await page.getByRole('button', { name: 'Backup erstellen' }).click();
    const ready = page.getByRole('dialog', { name: 'Backup ist bereit' });
    await ready.getByRole('button', { name: 'Teilen' }).click();
    await expect(ready).toBeHidden();

    const shared = await page.evaluate(
      () => (window as unknown as { sharedFiles: string[] }).sharedFiles,
    );
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatch(/^lernapp-backup-.*\.zip$/);
    await expect(page.getByText('noch nie')).toBeHidden();
  });
});
