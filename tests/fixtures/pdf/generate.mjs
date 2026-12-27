// Writes the synthetic fixture PDFs of TESTING.md §4.6 (no copyrighted scripts, no dependency).
// Run: node tests/fixtures/pdf/generate.mjs — the output is committed; rerun only to change it.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const OUT = new URL('./', import.meta.url);

/** WinAnsi bytes for the text; PDF string escapes for ( ) \. */
function pdfString(text) {
  const map = { '–': 0x96, '„': 0x84, '“': 0x93, '”': 0x94 };
  const bytes = [...text].map((char) => map[char] ?? char.charCodeAt(0));
  return Buffer.from(bytes)
    .toString('latin1')
    .replace(/[\\()]/g, (c) => `\\${c}`);
}

/** Content stream: one text line per entry, top to bottom. */
function textStream(lines) {
  const ops = lines.map(
    (line, index) => `BT /F1 11 Tf 56 ${String(780 - index * 16)} Td (${pdfString(line)}) Tj ET`,
  );
  return ops.join('\n');
}

/** A 40×40 grey "scan": an image and no text at all. */
const SCAN_STREAM = 'q 480 0 0 680 56 80 cm /Im1 Do Q';
const SCAN_IMAGE = Buffer.alloc(40 * 40, 0x99);

function rc4(key, data) {
  const s = Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const out = Buffer.alloc(data.length);
  let i = 0;
  j = 0;
  for (let n = 0; n < data.length; n++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    out[n] = data[n] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}

const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
const padded = (password) => Buffer.concat([Buffer.from(password, 'latin1'), PAD]).subarray(0, 32);
const md5 = (...parts) => createHash('md5').update(Buffer.concat(parts)).digest();

/** Standard security handler, revision 2 (40-bit RC4): enough to demand a password. */
function encryption(userPassword, ownerPassword, fileId) {
  const ownerKey = md5(padded(ownerPassword)).subarray(0, 5);
  const o = rc4(ownerKey, padded(userPassword));
  const p = Buffer.alloc(4);
  p.writeInt32LE(-44);
  const key = md5(padded(userPassword), o, p, fileId).subarray(0, 5);
  const u = rc4(key, PAD);
  return { key, o, u, p: -44 };
}

/**
 * Builds a PDF from pages ({ stream, scan? }) with optional page labels and encryption.
 * Objects: 1 catalog, 2 pages, 3 font, 4 image, then per page: page + content.
 */
function buildPdf(pages, { pageLabels = null, encrypt = null, title = null } = {}) {
  const fileId = createHash('md5').update(JSON.stringify(pages)).digest();
  const crypt = encrypt ? encryption(encrypt.user, encrypt.owner, fileId) : null;
  const objects = [];
  const encryptBytes = (num, data) => {
    if (!crypt) {
      return data;
    }
    const objectKey = md5(crypt.key, Buffer.from([num & 255, (num >> 8) & 255, 0, 0, 0])).subarray(
      0,
      10,
    );
    return rc4(objectKey, data);
  };
  const stream = (num, dict, data) => {
    const body = encryptBytes(num, Buffer.from(data, 'latin1'));
    return Buffer.concat([
      Buffer.from(`<< ${dict} /Length ${String(body.length)} >>\nstream\n`, 'latin1'),
      body,
      Buffer.from('\nendstream', 'latin1'),
    ]);
  };
  const kids = pages.map((_, index) => `${String(5 + index * 2)} 0 R`).join(' ');
  const labels = pageLabels ? ` /PageLabels << /Nums [${pageLabels}] >>` : '';
  objects.push(`<< /Type /Catalog /Pages 2 0 R${labels} >>`);
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${String(pages.length)} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push(
    stream(
      4,
      '/Type /XObject /Subtype /Image /Width 40 /Height 40 /ColorSpace /DeviceGray /BitsPerComponent 8',
      SCAN_IMAGE.toString('latin1'),
    ),
  );
  pages.forEach((page, index) => {
    const content = 6 + index * 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 4 0 R >> >> /Contents ${String(content)} 0 R >>`,
    );
    objects.push(stream(content, '', page.stream));
  });
  let infoRef = '';
  if (title) {
    const num = objects.length + 1;
    // PDFDocEncoding: the en dash is 0x85.
    const titleBytes = encryptBytes(
      num,
      Buffer.from(title.replaceAll('–', '\x85'), 'latin1'),
    ).toString('hex');
    objects.push(`<< /Title <${titleBytes}> >>`);
    infoRef = ` /Info ${String(num)} 0 R`;
  }
  let encryptRef = '';
  if (crypt) {
    const num = objects.length + 1;
    objects.push(
      `<< /Filter /Standard /V 1 /R 2 /O <${crypt.o.toString('hex')}> /U <${crypt.u.toString('hex')}> /P ${String(crypt.p)} >>`,
    );
    encryptRef = ` /Encrypt ${String(num)} 0 R`;
  }

  const chunks = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const offsets = [];
  let length = chunks[0].length;
  objects.forEach((object, index) => {
    offsets.push(length);
    const body = Buffer.isBuffer(object) ? object : Buffer.from(object, 'latin1');
    const chunk = Buffer.concat([
      Buffer.from(`${String(index + 1)} 0 obj\n`, 'latin1'),
      body,
      Buffer.from('\nendobj\n', 'latin1'),
    ]);
    chunks.push(chunk);
    length += chunk.length;
  });
  const xref = [
    'xref',
    `0 ${String(objects.length + 1)}`,
    '0000000000 65535 f ',
    ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${String(objects.length + 1)} /Root 1 0 R${infoRef}${encryptRef} /ID [<${fileId.toString('hex')}> <${fileId.toString('hex')}>] >>`,
    'startxref',
    String(length),
    '%%EOF',
    '',
  ].join('\n');
  chunks.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(chunks);
}

const BODY = [
  'Eine Relation ist in der ersten Normalform, wenn alle Attributwerte atomar sind.',
  'Die zweite Normalform verlangt zusätzlich, dass jedes Nichtschlüsselattribut voll',
  'funktional vom gesamten Schlüssel abhängt.',
  'Transaktionen erfüllen die ACID-Eigenschaften: Atomarität, Konsistenz, Isolation',
  'und Dauerhaftigkeit.',
];

const textPage = (lines) => ({ stream: textStream(lines) });
const scanPage = { stream: SCAN_STREAM };

const fixtures = {
  'text.pdf': buildPdf(
    [
      textPage(['Kapitel 1 – Normalformen', ...BODY.slice(0, 3)]),
      textPage(['Kapitel 2 – Transaktionen', ...BODY.slice(3)]),
    ],
    { title: 'Datenbanksysteme – Skript' },
  ),
  'scanned.pdf': buildPdf([scanPage, scanPage]),
  'mixed.pdf': buildPdf([
    textPage(['Seite mit Text', ...BODY.slice(0, 3)]),
    scanPage,
    textPage(['Wieder Text', ...BODY.slice(3)]),
  ]),
  'page-labels.pdf': buildPdf(
    [
      textPage([
        'Vorwort',
        'Dieses Skript führt in Datenbanken ein und ist für das erste Semester.',
      ]),
      textPage(['Inhalt', 'Kapitel 1 Normalformen, Kapitel 2 Transaktionen und mehr.']),
      textPage(['Kapitel 1', ...BODY.slice(0, 3)]),
      textPage(['Kapitel 2', ...BODY.slice(3)]),
    ],
    { pageLabels: '0 << /S /r >> 2 << /S /D >>' },
  ),
  'headers-footers.pdf': buildPdf(
    [
      ['Die Normali-', 'sierung zerlegt Relationen, um Anomalien beim Ändern zu vermeiden.'],
      ['Ein Index beschleunigt Abfragen,', 'kostet aber Zeit beim Einfügen neuer Zeilen.'],
      ['Sperren verhindern, dass parallele Trans-', 'aktionen sich gegenseitig stören.'],
      ['Sichten fassen Abfragen zusammen und', 'verbergen Spalten vor einzelnen Nutzern.'],
    ].map((body, index) =>
      textPage(['Datenbanksysteme – Skript WS 2026', ...body, `Seite ${String(index + 1)} von 4`]),
    ),
  ),
  'encrypted.pdf': buildPdf([textPage(['Geheim', ...BODY.slice(0, 2)])], {
    encrypt: { user: 'geheim', owner: 'besitzer' },
  }),
};

for (const [name, bytes] of Object.entries(fixtures)) {
  writeFileSync(new URL(name, OUT), bytes);
}
