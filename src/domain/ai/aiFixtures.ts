/**
 * The saved sample answers of TESTING.md §4.7, for unit tests only. Loaded at build time of
 * the test run; the app itself never imports this file.
 */
const FILES = import.meta.glob<string>('../../../tests/fixtures/ai-import/*.{json,txt}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export function aiFixture(name: string): string {
  const content = FILES[`../../../tests/fixtures/ai-import/${name}`];
  if (content === undefined) {
    throw new Error(`unknown AI fixture ${name}`);
  }
  return content;
}
