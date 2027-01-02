import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from './useMediaQuery';

describe('useMediaQuery', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports a match without matchMedia, so components stay rendered in tests', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'));
    expect(result.current).toBe(true);
  });

  it('follows changes of the media query', () => {
    let matches = false;
    let listener: () => void = () => undefined;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return matches;
      },
      media: query,
      addEventListener: (_type: string, callback: () => void) => {
        listener = callback;
      },
      removeEventListener: () => undefined,
    }));
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'));
    expect(result.current).toBe(false);

    matches = true;
    act(() => {
      listener();
    });
    expect(result.current).toBe(true);
  });
});
