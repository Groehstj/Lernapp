import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../../../data/db';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { de } from '../../../shared/i18n/de';
import { ToastProvider } from '../../../shared/ui';
import { StudySettings } from './StudySettings';

const texts = de.settings.study;

beforeEach(async () => {
  await db.settings.clear();
  await settingsRepository.ensure(Date.now());
});

function renderSettings() {
  render(
    <ToastProvider>
      <StudySettings />
    </ToastProvider>,
  );
}

async function saved() {
  const settings = await settingsRepository.get();
  if (!settings) {
    throw new Error('settings missing');
  }
  return settings;
}

describe('StudySettings (F-SET-02)', () => {
  it('F-GOAL-01: saves a new card limit when the field is left', async () => {
    renderSettings();
    const field = await screen.findByLabelText(texts.newCardsPerDay);
    expect(field).toHaveValue('20');

    await userEvent.clear(field);
    await userEvent.type(field, '35');
    await userEvent.tab();

    await waitFor(async () => {
      expect((await saved()).newCardsPerDay).toBe(35);
    });
  });

  it('does not save an invalid limit and explains why', async () => {
    renderSettings();
    const field = await screen.findByLabelText(texts.reviewsPerDay);

    await userEvent.clear(field);
    await userEvent.type(field, '-3');
    await userEvent.tab();

    expect(await screen.findByText(texts.limitInvalid)).toBeVisible();
    expect((await saved()).reviewsPerDay).toBe(200);
  });

  it('F-GOAL-03: sets an own daily goal and clears it back to the default', async () => {
    renderSettings();
    const field = await screen.findByLabelText(texts.dailyGoal);
    expect(field).toHaveValue('');

    await userEvent.type(field, '30');
    await userEvent.tab();
    await waitFor(async () => {
      expect((await saved()).dailyGoal).toBe(30);
    });

    await userEvent.clear(field);
    await userEvent.tab();
    await waitFor(async () => {
      expect((await saved()).dailyGoal).toBeNull();
    });
  });

  it('F-GOAL-03: text that is not a whole number keeps the saved goal', async () => {
    await settingsRepository.update({ dailyGoal: 12 }, Date.now());
    renderSettings();
    const field = await screen.findByLabelText(texts.dailyGoal);
    await waitFor(() => {
      expect(field).toHaveValue('12');
    });

    for (const input of ['12e', '1e3', '1.5']) {
      await userEvent.clear(field);
      await userEvent.type(field, input);
      await userEvent.tab();
      expect(await screen.findByText(texts.dailyGoalInvalid)).toBeVisible();
    }
    expect((await saved()).dailyGoal).toBe(12);
  });

  it('F-GOAL-03: rejects a daily goal of 0', async () => {
    renderSettings();
    const field = await screen.findByLabelText(texts.dailyGoal);
    await userEvent.type(field, '0');
    await userEvent.tab();

    expect(await screen.findByText(texts.dailyGoalInvalid)).toBeVisible();
    expect((await saved()).dailyGoal).toBeNull();
  });

  it('F-GOAL-02: changes the day boundary', async () => {
    renderSettings();
    await userEvent.selectOptions(await screen.findByLabelText(texts.dayStartHour), '6');
    await waitFor(async () => {
      expect((await saved()).dayStartHour).toBe(6);
    });
  });

  it('F-FSRS-02: saves the desired retention within 70–97 %', async () => {
    renderSettings();
    const slider = await screen.findByRole('slider', { name: texts.desiredRetention });
    expect(slider).toHaveAttribute('min', '70');
    expect(slider).toHaveAttribute('max', '97');

    fireEvent.change(slider, { target: { value: '85' } });
    fireEvent.blur(slider);

    await waitFor(async () => {
      expect((await saved()).desiredRetention).toBeCloseTo(0.85);
    });
  });

  it('F-FSRS-03/04: saves maximum interval and fuzz', async () => {
    renderSettings();
    const field = await screen.findByLabelText(texts.maximumInterval);
    await userEvent.clear(field);
    await userEvent.type(field, '365');
    await userEvent.tab();
    await userEvent.click(screen.getByRole('switch', { name: texts.fuzz }));

    await waitFor(async () => {
      const settings = await saved();
      expect(settings.maximumIntervalDays).toBe(365);
      expect(settings.enableFuzz).toBe(false);
    });
  });
});
