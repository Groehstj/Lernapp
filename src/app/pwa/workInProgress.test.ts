import { isWorkInProgressHash } from './workInProgress';

describe('ARCHITECTURE.md §7.2: update notice waits during a study session or AI import', () => {
  it('recognises the study route with and without filters', () => {
    expect(isWorkInProgressHash('#/lernen')).toBe(true);
    expect(isWorkInProgressHash('#/lernen?deck=abc&tags=x,y')).toBe(true);
  });

  it('recognises an open AI import, but not the AI start page', () => {
    expect(isWorkInProgressHash('#/ki-karten?import=abc')).toBe(true);
    expect(isWorkInProgressHash('#/ki-karten')).toBe(false);
  });

  it('does not hold the notice back elsewhere', () => {
    expect(isWorkInProgressHash('')).toBe(false);
    expect(isWorkInProgressHash('#/')).toBe(false);
    expect(isWorkInProgressHash('#/decks')).toBe(false);
    expect(isWorkInProgressHash('#/lernen-extra')).toBe(false);
  });
});
