import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../../data/db';
import { settingsRepository } from '../../data/repositories/settingsRepository';
import { de } from '../../shared/i18n/de';
import { ToastProvider } from '../../shared/ui';
import { Onboarding, OnboardingDialog } from './Onboarding';

const texts = de.onboarding;

describe('OnboardingDialog', () => {
  it('NF-PLAT-03: shows the iOS home-screen hint instead of the generic install tip', () => {
    render(<OnboardingDialog open showIosHint showInstallHint onDone={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: texts.title })).toBeVisible();
    expect(screen.getByText(texts.iosHint)).toBeVisible();
    expect(screen.queryByText(texts.installHint)).not.toBeInTheDocument();
  });

  it('shows the install tip on other browsers and nothing when already installed', () => {
    const { rerender } = render(
      <OnboardingDialog open showIosHint={false} showInstallHint onDone={vi.fn()} />,
    );
    expect(screen.getByText(texts.installHint)).toBeVisible();

    rerender(
      <OnboardingDialog open showIosHint={false} showInstallHint={false} onDone={vi.fn()} />,
    );
    expect(screen.queryByText(texts.installHint)).not.toBeInTheDocument();
  });
});

describe('Onboarding', () => {
  beforeEach(async () => {
    await db.settings.clear();
  });

  it('appears on the first start and is stored as done afterwards', async () => {
    await settingsRepository.ensure(Date.now());
    render(
      <ToastProvider>
        <Onboarding />
      </ToastProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: texts.start }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => {
      expect((await settingsRepository.get())?.onboardingDone).toBe(true);
    });
  });

  it('stays hidden once onboarding is done', async () => {
    await settingsRepository.update({ onboardingDone: true }, Date.now());
    render(
      <ToastProvider>
        <Onboarding />
      </ToastProvider>,
    );

    // Give the live query time to resolve before asserting absence.
    await waitFor(async () => {
      expect(await settingsRepository.get()).toBeDefined();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
