import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CardScheduling, Review } from '../../data/schemas';
import { createNewCardScheduling } from '../scheduling/newCardScheduling';
import {
  cardInventory,
  correctRates,
  dueForecast,
  rateOf,
  selectDifficultCards,
} from './cardStats';

beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Berlin');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

const local = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).getTime();

function card(id: string, overrides: Partial<CardScheduling> = {}): CardScheduling {
  return { ...createNewCardScheduling(id, 0, 0), ...overrides };
}

type RatedReview = Pick<Review, 'rating' | 'stateBefore' | 'reviewedAt'>;

describe('correct rates (F-DASH-04)', () => {
  const since = local(2026, 12, 27, 4);
  const reviews: RatedReview[] = [
    { rating: 3, stateBefore: 0, reviewedAt: since + 1 },
    { rating: 1, stateBefore: 0, reviewedAt: since + 2 },
    { rating: 2, stateBefore: 2, reviewedAt: since + 3 },
    { rating: 4, stateBefore: 1, reviewedAt: since + 4 },
    { rating: 1, stateBefore: 3, reviewedAt: since + 5 },
    { rating: 1, stateBefore: 2, reviewedAt: since - 1 },
  ];

  it('counts "Nochmal" as wrong and splits new from repeated cards', () => {
    expect(correctRates(reviews, since)).toEqual({
      new: { correct: 1, total: 2 },
      review: { correct: 2, total: 3 },
      all: { correct: 3, total: 5 },
    });
  });

  it('has no rate without reviews', () => {
    expect(rateOf({ correct: 0, total: 0 })).toBeNull();
    expect(rateOf({ correct: 3, total: 4 })).toBe(0.75);
  });
});

describe('card inventory (F-DASH-05)', () => {
  it('counts relearning cards as learning', () => {
    const states = [0, 0, 1, 3, 2, 2, 2].map((state, index) =>
      card(String(index), { state: state as CardScheduling['state'] }),
    );
    expect(cardInventory(states)).toEqual({ new: 2, learning: 2, review: 3, total: 7 });
  });
});

describe('due forecast (F-DASH-06)', () => {
  it('puts overdue cards on today, counts per study day and skips new cards', () => {
    const forecast = dueForecast(
      [
        card('overdue', { state: 2, due: local(2026, 12, 20, 9) }),
        card('tonight', { state: 2, due: local(2026, 12, 28, 3) }),
        card('tomorrow', { state: 1, due: local(2026, 12, 28, 4) }),
        card('later', { state: 2, due: local(2027, 1, 25, 12) }),
        card('outside', { state: 2, due: local(2027, 1, 26, 12) }),
        card('new', { state: 0, due: local(2026, 12, 27, 9) }),
      ],
      '2026-12-27',
      4,
    );
    expect(forecast).toHaveLength(30);
    expect(forecast[0]).toEqual({ key: '2026-12-27', count: 2 });
    expect(forecast[1]).toEqual({ key: '2026-12-28', count: 1 });
    expect(forecast[29]).toEqual({ key: '2027-01-25', count: 1 });
    expect(forecast.reduce((sum, day) => sum + day.count, 0)).toBe(4);
  });
});

describe('difficult cards (F-DASH-07)', () => {
  it('lists often forgotten or very hard cards, most forgotten first, never new ones', () => {
    const selected = selectDifficultCards([
      card('easy', { state: 2, lapses: 0, difficulty: 3 }),
      card('hard', { state: 2, lapses: 0, difficulty: 9 }),
      card('forgotten', { state: 2, lapses: 5, difficulty: 6 }),
      card('three', { state: 3, lapses: 3, difficulty: 7 }),
      card('new', { state: 0, lapses: 0, difficulty: 9 }),
    ]);
    expect(selected.map((entry) => entry.flashcardId)).toEqual(['forgotten', 'three', 'hard']);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 80 }, (_, index) =>
      card(String(index), { state: 2, lapses: 4 }),
    );
    expect(selectDifficultCards(many)).toHaveLength(50);
  });
});
