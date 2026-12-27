/**
 * One colour per learning state, the same in the study session (F-STUDY-07) and the statistics
 * (F-DASH-05), so "Lernend" always looks alike. Class names are spelled out for Tailwind.
 */
export const LEARNING_STATE_COLORS = {
  new: { text: 'text-accent', fill: 'var(--color-accent)' },
  learning: { text: 'text-danger', fill: 'var(--color-danger)' },
  review: { text: 'text-success', fill: 'var(--color-success)' },
} as const;

export type LearningStateKind = keyof typeof LEARNING_STATE_COLORS;
