import { aiFixture } from './aiFixtures';
import { MAX_RESPONSE_BYTES } from './importFormat';
import { parseResponse, type ParseResult } from './parseResponse';

function failure(result: ParseResult) {
  return result.ok ? null : result.error;
}

describe('parseResponse', () => {
  it('F-AI-03: reads a valid answer with its document, notes and cards', () => {
    const result = parseResponse(aiFixture('valid.json'));

    expect(result.ok && result.value).toMatchObject({
      formatVersion: 1,
      promptVersion: '1.0.0',
      documentTitle: 'Datenbanksysteme – Skript',
      pageRange: '31-58',
      complete: true,
      notes: 'Seiten 41–42 enthalten nur Übungsaufgaben ohne Lösungen.',
    });
    expect(result.ok && result.value.cards).toHaveLength(3);
  });

  it('F-AI-03: ignores the code fence and the text around the JSON', () => {
    const result = parseResponse(aiFixture('codeblock-with-text.txt'));

    expect(result.ok && result.value.cards).toHaveLength(2);
  });

  it('F-AI-03: joins an answer given in two parts; the last part says whether it is complete', () => {
    const result = parseResponse(aiFixture('two-parts.txt'));

    expect(result.ok && result.value).toMatchObject({
      complete: true,
      notes: 'Fortsetzung von Teil 1.',
    });
    expect(result.ok && result.value.cards).toHaveLength(3);
  });

  it('F-AI-04: rejects an answer without JSON', () => {
    expect(failure(parseResponse(aiFixture('no-json.txt')))).toEqual({ kind: 'noJson' });
    expect(failure(parseResponse('Hier ein Beispiel: {x} und {}'))).toEqual({ kind: 'noJson' });
  });

  it('F-AI-04: rejects a cut-off answer', () => {
    expect(failure(parseResponse(aiFixture('truncated.txt')))).toEqual({ kind: 'truncated' });
  });

  it('F-AI-04: points to the typographic quotes that break the JSON', () => {
    const error = failure(parseResponse(aiFixture('typographic-quotes.txt')));

    expect(error).toMatchObject({ kind: 'invalidJson', typographicQuotes: true, line: 5 });
  });

  it('F-AI-04: a fully typographic answer gets the quotes hint, not "no JSON"', () => {
    expect(failure(parseResponse(aiFixture('all-typographic.txt')))).toMatchObject({
      kind: 'invalidJson',
      typographicQuotes: true,
    });
  });

  it('F-AI-04: rejects a wrong format and a newer format version', () => {
    expect(failure(parseResponse(aiFixture('wrong-format.json')))).toEqual({
      kind: 'wrongFormat',
    });
    expect(failure(parseResponse(aiFixture('newer-version.json')))).toEqual({
      kind: 'newerVersion',
      version: 2,
    });
  });

  it('F-AI-04: names the field of a broken structure', () => {
    const answer = JSON.stringify({
      format: 'lernapp-cards',
      formatVersion: 1,
      document: { title: '' },
      cards: [{}],
    });

    expect(failure(parseResponse(answer))).toEqual({
      kind: 'invalidStructure',
      field: 'document.title',
    });
  });

  it('F-AI-04: a broken part rejects the whole answer instead of losing its cards', () => {
    const valid = aiFixture('valid.json');
    const broken = valid.replace('"complete": true', '"complete": true,,');

    expect(failure(parseResponse(`${valid}\n${broken}`))).toMatchObject({ kind: 'invalidJson' });
  });

  it('F-AI-04: rejects answers over 2 MB', () => {
    expect(failure(parseResponse('x'.repeat(MAX_RESPONSE_BYTES + 1)))).toEqual({
      kind: 'tooLarge',
    });
  });

  it('braces inside strings do not end the block', () => {
    const answer = aiFixture('valid.json').replace(
      'Was ist eine Transaktion',
      'Was ist {eine} \\"Transaktion\\" }',
    );

    expect(parseResponse(answer).ok).toBe(true);
  });
});
