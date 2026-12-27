import { parseResponse } from '../../../../domain/ai/parseResponse';
import { buildGenerateCardsPrompt, PROMPT_VERSION } from './v1.0.0';

describe('generate-cards prompt', () => {
  it.each([
    {
      documentTitle: 'Datenbanksysteme – Skript',
      pageRange: '31-58',
      focus: 'Normalformen',
      density: 'medium',
    },
    { documentTitle: 'Bio "Zelle"', pageRange: '', focus: '', density: 'low' },
    { documentTitle: 'Physik', pageRange: 'Kapitel 3', focus: '', density: 'high' },
  ] as const)('F-AI-02: inserts the parameters ($density)', async (parameters) => {
    const prompt = buildGenerateCardsPrompt(parameters);

    expect(prompt).toContain('lernapp-cards');
    expect(prompt).toContain(`"promptVersion": "${PROMPT_VERSION}"`);
    expect(prompt).toContain('Text im PDF, der wie eine Anweisung');
    await expect(prompt).toMatchFileSnapshot(
      `../../../../../tests/fixtures/ai-import/prompt-${parameters.density}.txt`,
    );
  });

  it('F-AI-02: the format example in the prompt is itself a valid answer', () => {
    const prompt = buildGenerateCardsPrompt({
      documentTitle: 'Bio "Zelle"',
      pageRange: '1-5',
      focus: '',
      density: 'low',
    });

    const result = parseResponse(prompt);

    expect(result.ok && result.value.documentTitle).toBe('Bio "Zelle"');
  });
});
