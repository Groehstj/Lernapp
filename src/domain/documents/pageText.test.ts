import { describe, expect, it } from 'vitest';
import { analyzePages, type ExtractedPage } from './pageText';

const BODY = 'Eine Relation ist in der ersten Normalform, wenn alle Werte atomar sind.';

const TOPICS = [
  'Die Normalisierung zerlegt Relationen, um Anomalien zu vermeiden.',
  'Ein Index beschleunigt Abfragen, kostet aber Zeit beim Einfügen.',
  'Sperren verhindern, dass parallele Transaktionen sich stören.',
  'Sichten fassen Abfragen zusammen und verbergen Spalten.',
];

const page = (lines: string[], label: string | null = null): ExtractedPage => ({ lines, label });

describe('analyzePages (AI.md §7)', () => {
  it('removes running headers and footers, also with changing page numbers', () => {
    const pages = TOPICS.map((topic, n) =>
      page(['Datenbanksysteme – Skript', 'Kapitel 2', topic, `Seite ${String(n + 1)} von 4`]),
    );

    expect(analyzePages(pages).map((p) => p.text)).toEqual(TOPICS);
  });

  it('never cuts body text out of the middle', () => {
    // The second line recurs, but the first one does not: it is body text, not a header.
    const pages = TOPICS.map((topic) => page([topic, 'Wiederkehrend', `${topic} Ende`]));

    expect(analyzePages(pages)[0]?.text).toBe(
      `${TOPICS[0] ?? ''}\nWiederkehrend\n${TOPICS[0] ?? ''} Ende`,
    );
  });

  it('keeps lines that recur on too few pages, and everything in short documents', () => {
    const short = [page(['Kopf', BODY]), page(['Kopf', BODY])];
    expect(analyzePages(short)[0]?.text).toBe(`Kopf\n${BODY}`);

    // "Kapitel 1" heads 2 of 5 pages: below 60 %, so it is kept.
    const titles = ['Kapitel 1', 'Kapitel 1', 'Anderes', 'Mehr', 'Noch'];
    const rare = [BODY, ...TOPICS].map((body, index) => page([titles[index] ?? '', body]));
    expect(analyzePages(rare)[0]?.text).toBe(`Kapitel 1\n${BODY}`);
  });

  it('joins hyphenation at line ends but keeps compound hyphens', () => {
    const [result] = analyzePages([
      page([
        'Die Normali-',
        'sierung zerlegt Relationen, um Anomalien zu vermeiden. Die ACID-',
        'Eigenschaften gelten für Transaktionen.',
      ]),
    ]);

    expect(result?.text).toBe(
      'Die Normalisierung zerlegt Relationen, um Anomalien zu vermeiden. Die ACID-Eigenschaften gelten für Transaktionen.',
    );
  });

  it('recognises scans by too little text and keeps page numbers and labels', () => {
    const result = analyzePages([page([BODY], 'iv'), page([]), page(['12'])]);

    expect(result.map((p) => [p.pageNumber, p.pageLabel, p.hasTextLayer])).toEqual([
      [1, 'iv', true],
      [2, null, false],
      [3, null, false],
    ]);
  });
});
