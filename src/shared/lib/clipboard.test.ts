import { copyText } from './clipboard';

describe('copyText', () => {
  it('F-AI-02: writes the text to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    expect(await copyText('Prompt', { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Prompt');
  });

  it('reports false without a clipboard or when the browser refuses', async () => {
    expect(await copyText('Prompt', undefined)).toBe(false);
    expect(await copyText('Prompt', {})).toBe(false);
    expect(
      await copyText('Prompt', { writeText: vi.fn().mockRejectedValue(new Error('denied')) }),
    ).toBe(false);
  });
});
