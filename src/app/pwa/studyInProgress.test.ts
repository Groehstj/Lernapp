import { isStudyHash } from './studyInProgress';

describe('ARCHITECTURE.md §7.2: update notice waits during a study session', () => {
  it('recognises the study route with and without filters', () => {
    expect(isStudyHash('#/lernen')).toBe(true);
    expect(isStudyHash('#/lernen?deck=abc&tags=x,y')).toBe(true);
  });

  it('does not hold the notice back elsewhere', () => {
    expect(isStudyHash('')).toBe(false);
    expect(isStudyHash('#/')).toBe(false);
    expect(isStudyHash('#/decks')).toBe(false);
    expect(isStudyHash('#/lernen-extra')).toBe(false);
  });
});
