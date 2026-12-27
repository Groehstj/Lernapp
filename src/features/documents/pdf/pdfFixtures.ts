/**
 * The fixture PDFs of TESTING.md §4.6 as bytes, for tests only; the app never imports this file.
 * Inlined at test time, because the app's TypeScript setup has no Node file API.
 */
const FILES = import.meta.glob<string>('../../../../tests/fixtures/pdf/*.pdf', {
  query: '?inline',
  import: 'default',
  eager: true,
});

export function pdfFixture(name: string): Uint8Array<ArrayBuffer> {
  const dataUrl = FILES[`../../../../tests/fixtures/pdf/${name}`];
  if (dataUrl === undefined) {
    throw new Error(`unknown PDF fixture ${name}`);
  }
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
