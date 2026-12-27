import { aiFixture } from './aiFixtures';
import {
  checkQuality,
  isNoticeable,
  prepareCard,
  type CardContent,
  type QualityContext,
} from './cardChecks';
import { nextPageRange } from './pageRange';
import { parseResponse } from './parseResponse';
import { sanitizeCardText } from './sanitize';
import { findDuplicates, minSharedTrigrams, trigrams } from './similarity';

function cardsOf(fixture: string): unknown[] {
  const result = parseResponse(aiFixture(fixture));
  if (!result.ok) {
    throw new Error(result.error.kind);
  }
  return result.value.cards;
}

const CLEAN: QualityContext = {
  validationErrors: [],
  sanitized: false,
  duplicate: false,
  pageCount: null,
  quote: 'notChecked',
};

function content(overrides: Partial<CardContent> = {}): CardContent {
  return {
    front: 'Was ist ein Primärschlüssel?',
    back: 'Ein Attribut, das jedes Tupel eindeutig identifiziert.',
    topic: null,
    pageStart: 3,
    pageEnd: 3,
    quote: 'Der Primärschlüssel identifiziert jedes Tupel',
    ...overrides,
  };
}

describe('prepareCard', () => {
  it('F-AI-04: marks invalid cards and names the fields; valid ones stay importable', () => {
    const prepared = cardsOf('invalid-card.json').map(prepareCard);

    expect(prepared.map((card) => card.validationErrors)).toEqual([
      [],
      ['front', 'back'],
      ['front'],
      [],
    ]);
    expect(prepared[2]?.content.back).toBe('Zahl statt Text');
  });

  it('F-AI-05: keeps missing pages and quotes as null; one page fills the other', () => {
    expect(prepareCard({ front: 'Frage?', back: 'A' }).content).toMatchObject({
      pageStart: null,
      pageEnd: null,
      quote: null,
    });
    expect(prepareCard({ front: 'Frage?', back: 'A', pageEnd: 4 }).content).toMatchObject({
      pageStart: 4,
      pageEnd: 4,
    });
  });

  it('F-AI-04: pageEnd before pageStart is invalid', () => {
    const card = prepareCard({ front: 'Frage?', back: 'A', pageStart: 5, pageEnd: 3 });

    expect(card.validationErrors).toEqual(['pageEnd']);
  });
});

describe('sanitizeCardText', () => {
  it('F-AI-06: removes HTML, scripts, images, links and URLs but keeps code', () => {
    const [unsafe, code] = cardsOf('unsafe-content.json').map(prepareCard);

    expect(unsafe?.content.front).toBe('Was ist SQL?');
    expect(unsafe?.content.back).toBe('Eine Abfragesprache, siehe Doku und oder.');
    expect(unsafe?.sanitized).toBe(true);
    expect(code?.content.back).toBe(
      'Mit dem Element `<p>`, zum Beispiel:\n\n```html\n<p>Text</p>\n```',
    );
    expect(code?.sanitized).toBe(false);
  });

  it('leaves formulas with < and > alone and keeps "data:" in sentences', () => {
    for (const text of [
      'Es gilt $a<b$ und $c>d$.',
      'Menge: $\\{x \\mid 0<x \\land x>5\\}$',
      '$$\\{x \\mid 0<x \\land x>5\\}$$',
      'Big data: große Datenmengen',
    ]) {
      expect(sanitizeCardText(text)).toEqual({ text, changed: false });
    }
  });
});

describe('findDuplicates', () => {
  it('F-AI-06: marks the later of two similar fronts and fronts already in the deck', () => {
    const fronts = cardsOf('duplicates.json').map((card) => prepareCard(card).content.front);

    expect(findDuplicates(fronts, [], 0.85)).toEqual([false, true, false, false, false]);
    expect(
      findDuplicates(
        ['Warum zerlegt man Relationen bei der Normalisierung?'],
        [fronts[2] ?? ''],
        0.85,
      ),
    ).toEqual([true]);
  });

  it('finds exactly what comparing every pair finds', () => {
    const words = ['Index', 'Relation', 'Schlüssel', 'Normalform', 'Sicht', 'Tabelle'];
    const texts = Array.from({ length: 120 }, (_, i) => {
      const a = words[i % words.length] ?? '';
      const b = words[(i * 5) % words.length] ?? '';
      // Every 5th text repeats a short question (duplicates), the rest differ in a number.
      return i % 5 === 0
        ? `Was ist ein ${a}?`
        : `Wie hängen ${a} und ${b} in Beispiel ${String(i * 7919)} zusammen?`;
    });
    const existing = texts.slice(0, 60);
    const candidates = texts.slice(60);
    const similar = (x: string, y: string) => {
      const a = trigrams(x);
      const b = trigrams(y);
      const shared = [...a].filter((gram) => b.has(gram)).length;
      return shared / (a.size + b.size - shared) >= 0.85;
    };
    const expected = candidates.map((text, i) =>
      [...existing, ...candidates.slice(0, i)].some((other) => similar(text, other)),
    );

    expect(findDuplicates(candidates, existing, 0.85)).toEqual(expected);
    expect(expected).toContain(true);
    expect(expected).toContain(false);
  });

  it('needs exactly ⌈t · size⌉ shared trigrams, despite floating point', () => {
    expect(minSharedTrigrams(0.56, 25)).toBe(14);
    expect(minSharedTrigrams(0.55, 100)).toBe(55);
    expect(minSharedTrigrams(0.85, 20)).toBe(17);
    expect(minSharedTrigrams(0.85, 21)).toBe(18);
  });

  it('ignores case, accents and punctuation', () => {
    expect(findDuplicates(['ÜBER DIE  Normalform!'], ['über die normalform'], 0.85)).toEqual([
      true,
    ]);
    expect(findDuplicates(['Was ist SQL?'], ['Was ist XML?'], 0.85)).toEqual([false]);
  });
});

describe('checkQuality', () => {
  it('F-AI-05/06: lists every issue in a fixed order; TOO_LONG is only a hint', () => {
    expect(checkQuality(content(), CLEAN)).toEqual([]);
    expect(
      checkQuality(content({ quote: null, back: 'x'.repeat(601) }), {
        ...CLEAN,
        validationErrors: ['back'],
        sanitized: true,
        duplicate: true,
        pageCount: 2,
      }),
    ).toEqual([
      'INVALID',
      'NO_SOURCE',
      'PAGE_OUT_OF_RANGE',
      'DUPLICATE',
      'CONTENT_SANITIZED',
      'TOO_LONG',
    ]);
    expect(isNoticeable(['TOO_LONG'])).toBe(false);
    expect(isNoticeable(['TOO_LONG', 'NO_SOURCE'])).toBe(true);
  });

  it('F-AI-06: finds the answer in the question, but not short answers or word parts', () => {
    const issues = (front: string, back: string) =>
      checkQuality(content({ front, back }), CLEAN).includes('ANSWER_IN_QUESTION');

    expect(issues('Was bedeutet ACID?', 'ACID')).toBe(true);
    expect(issues('Was ist 2 + 2?', '4')).toBe(false);
    expect(issues('Was ist eine Relation?', 'Rel')).toBe(false);
  });
});

describe('nextPageRange', () => {
  it('F-AI-13: suggests the following section of the same length', () => {
    expect(nextPageRange('31-58')).toBe('59-86');
    expect(nextPageRange('Seiten 31–58')).toBe('59-86');
    expect(nextPageRange('Kapitel 3')).toBeNull();
    expect(nextPageRange('58-31')).toBeNull();
  });
});
