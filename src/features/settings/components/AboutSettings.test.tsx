import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { de } from '../../../shared/i18n/de';
import { APP_VERSION } from '../../../shared/lib/appVersion';
import { rememberRegistration } from '../../../shared/pwa/updateCheck';
import { AboutSettings } from './AboutSettings';

const texts = de.settings.about;

afterEach(() => {
  rememberRegistration(undefined);
});

describe('AboutSettings', () => {
  it('F-SET-05: shows the version, the privacy note and the manual link', () => {
    render(<AboutSettings />);

    expect(screen.getByText(texts.version(APP_VERSION))).toBeVisible();
    expect(screen.getByText(texts.privacy)).toBeVisible();
    const manual = screen.getByRole('link', { name: texts.manual });
    expect(manual).toHaveAttribute('target', '_blank');
    expect(manual).toHaveAttribute('rel', 'noopener noreferrer');
    expect(manual).toHaveAccessibleDescription(texts.manualHint);
  });

  it('F-SET-05: the version comes from package.json, not the fallback', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('F-SET-05: "Nach Updates suchen" announces the result', async () => {
    rememberRegistration({
      installing: null,
      waiting: null,
      update: () => Promise.resolve(),
    } as unknown as ServiceWorkerRegistration);
    render(<AboutSettings />);

    await userEvent.click(screen.getByRole('button', { name: texts.checkUpdates }));

    expect(await screen.findByRole('status')).toHaveTextContent(texts.results.upToDate);
  });

  it('F-SET-05: without a service worker it explains where the check works', async () => {
    render(<AboutSettings />);

    await userEvent.click(screen.getByRole('button', { name: texts.checkUpdates }));

    expect(await screen.findByRole('status')).toHaveTextContent(texts.results.unavailable);
  });
});
