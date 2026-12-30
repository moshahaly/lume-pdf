import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import manropeUrl from '../assets/fonts/Manrope.ttf?url';
import newsreaderUrl from '../assets/fonts/Newsreader.ttf?url';

const W = 595.28;
const H = 841.89;
const INK = rgb(0.09, 0.1, 0.12);
const MUTED = rgb(0.38, 0.39, 0.41);
const PAPER = rgb(0.973, 0.96, 0.93);
const CREAM = rgb(0.98, 0.95, 0.89);
const ORANGE = rgb(1, 0.416, 0.239);
const RULE = rgb(0.85, 0.82, 0.77);
const GREEN = rgb(0.11, 0.42, 0.35);

type Fonts = {
  sans: PDFFont;
  sansBold: PDFFont;
  serif: PDFFont;
  serifItalic: PDFFont;
  serifBold: PDFFont;
};

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function paragraph(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  width: number,
  font: PDFFont,
  size: number,
  color = INK,
  lineHeight = size * 1.48,
): number {
  const lines = wrap(text, font, size, width);
  lines.forEach((line, i) => {
    page.drawText(line, { x, y: y - i * lineHeight, size, font, color });
  });
  return y - lines.length * lineHeight;
}

function frame(page: PDFPage, f: Fonts, label: string) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PAPER });
  page.drawRectangle({ x: 0, y: H - 10, width: W, height: 10, color: INK });
  page.drawCircle({ x: 48, y: H - 44, size: 6, color: ORANGE });
  page.drawText('LUME', { x: 60, y: H - 48, size: 11, font: f.sansBold, color: INK });
  page.drawText(label, { x: 98, y: H - 47.5, size: 8.5, font: f.sans, color: MUTED });
  page.drawLine({
    start: { x: 48, y: 50 },
    end: { x: W - 48, y: 50 },
    thickness: 0.7,
    color: RULE,
  });
  page.drawText('lume.pdf  /  sample document', {
    x: 48,
    y: 34,
    size: 8,
    font: f.sans,
    color: MUTED,
  });
  page.drawText(page.getSize().width ? '' : '', { x: 0, y: 0, size: 1, font: f.sans });
}

/** Builds a polished three-page sample document for the demo. */
export async function createSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  let f: Fonts;
  try {
    // Keep the serif face embedded in full for the sample's typography; the sans face is
    // subset because full variable-font embedding maps a few punctuation glyphs incorrectly
    // when PDF text is extracted.
    doc.registerFontkit(fontkit);
    const [manrope, newsreader] = await Promise.all([
      fetch(manropeUrl).then((res) => res.arrayBuffer()),
      fetch(newsreaderUrl).then((res) => res.arrayBuffer()),
    ]);
    const brandSans = await doc.embedFont(manrope, { subset: true });
    const brandSerif = await doc.embedFont(newsreader, { subset: false });
    f = {
      sans: brandSans,
      sansBold: await doc.embedFont(StandardFonts.HelveticaBold),
      serif: brandSerif,
      serifItalic: await doc.embedFont(StandardFonts.TimesRomanItalic),
      serifBold: brandSerif,
    };
  } catch {
    f = {
      sans: await doc.embedFont(StandardFonts.Helvetica),
      sansBold: await doc.embedFont(StandardFonts.HelveticaBold),
      serif: await doc.embedFont(StandardFonts.TimesRoman),
      serifItalic: await doc.embedFont(StandardFonts.TimesRomanItalic),
      serifBold: await doc.embedFont(StandardFonts.TimesRomanBold),
    };
  }
  doc.setTitle('The Quiet Guide to Better Documents');
  doc.setAuthor('Lume PDF');
  doc.setSubject('A sample document for the Lume PDF studio');
  doc.setCreator('Lume PDF');
  doc.setProducer('Lume PDF');

  // ---------------------------------------------------------------- Page 1
  const p1 = doc.addPage([W, H]);
  frame(p1, f, 'FIELD GUIDE  /  NO. 01');
  p1.drawText('The quiet guide to', { x: 48, y: 704, size: 46, font: f.serif, color: INK });
  p1.drawText('better documents.', { x: 48, y: 654, size: 46, font: f.serifItalic, color: INK });
  p1.drawRectangle({ x: 48, y: 640, width: 58, height: 3.5, color: ORANGE });
  paragraph(
    p1,
    'Most documents are not read. They are scanned, searched, signed, and filed. A good PDF makes all four effortless - and still looks considered when someone slows down to read it.',
    48,
    604,
    420,
    f.serif,
    14.5,
    INK,
    22,
  );
  p1.drawRectangle({ x: 48, y: 452, width: 499, height: 58, color: CREAM });
  paragraph(
    p1,
    'A PDF is a promise that the page will look the same on the other side of the world.',
    66,
    480,
    460,
    f.serifItalic,
    12.5,
    GREEN,
    18,
  );

  const cols = [
    {
      n: '01',
      h: 'Edit with intent',
      b: 'Add a missing clause, swap a logo, or drop in a signature. Keep the layout calm and let the change do one job well.',
    },
    {
      n: '02',
      h: 'Keep it private',
      b: 'Your contract, medical note, or invoice should not become someone else\u2019s upload. Work on the file on your own device.',
    },
    {
      n: '03',
      h: 'Leave no loose ends',
      b: 'Compress, protect, and check the pages before you send. A tidy handoff is part of the design.',
    },
  ];
  cols.forEach((c, i) => {
    const x = 48 + i * 172;
    p1.drawText(c.n, { x, y: 404, size: 10, font: f.sansBold, color: ORANGE });
    p1.drawLine({ start: { x, y: 394 }, end: { x: x + 140, y: 394 }, thickness: 0.7, color: RULE });
    p1.drawText(c.h, { x, y: 372, size: 14.5, font: f.serifBold, color: INK });
    paragraph(p1, c.b, x, 350, 144, f.sans, 8.8, MUTED, 13.4);
  });

  p1.drawRectangle({ x: 48, y: 76, width: 499, height: 82, color: INK });
  p1.drawText('Try it on this page', { x: 66, y: 132, size: 16, font: f.serifBold, color: PAPER });
  paragraph(
    p1,
    'Add your name with the Text tool. Draw a signature in Sign. Drop a highlighter across this sentence. Then download your edited PDF.',
    66,
    112,
    450,
    f.sans,
    9.2,
    rgb(0.86, 0.85, 0.82),
    13.5,
  );

  // ---------------------------------------------------------------- Page 2
  const p2 = doc.addPage([W, H]);
  frame(p2, f, 'AGREEMENT  /  ATLAS-2027');
  p2.drawText('Project Atlas', { x: 48, y: 706, size: 40, font: f.serifBold, color: INK });
  p2.drawText('Statement of Work', { x: 50, y: 676, size: 17, font: f.serifItalic, color: MUTED });
  p2.drawRectangle({ x: 48, y: 652, width: 499, height: 1, color: RULE });

  const meta = [
    ['Client', 'Northwind Ventures Ltd.'],
    ['Studio', 'Fieldnote Design Co.'],
    ['Effective date', '3 February 2027'],
    ['Completion date', '30 April 2027'],
  ];
  meta.forEach(([k, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 48 + col * 258;
    const y = 624 - row * 34;
    p2.drawText(k.toUpperCase(), { x, y, size: 7.5, font: f.sansBold, color: MUTED });
    p2.drawText(v, { x, y: y - 15, size: 10.5, font: f.sans, color: INK });
  });

  p2.drawText('1. Scope of work', { x: 48, y: 536, size: 15, font: f.serifBold, color: INK });
  paragraph(
    p2,
    'Fieldnote will design and deliver a nine-page investor update, a reusable presentation template, and a one-day messaging workshop for the Northwind leadership team.',
    48,
    514,
    499,
    f.serif,
    11.5,
    INK,
    17.5,
  );

  const scope = [
    'Discovery interview and review of existing brand materials.',
    'Editorial layout for the investor update in print and screen formats.',
    'Two structured revision rounds, with consolidated feedback in one document.',
    'Final source files, an editable template, and a short handover guide.',
  ];
  let sy = 450;
  scope.forEach((item) => {
    p2.drawCircle({ x: 53, y: sy + 3.5, size: 1.8, color: ORANGE });
    p2.drawText(item, { x: 64, y: sy, size: 9.8, font: f.sans, color: INK });
    sy -= 21;
  });

  p2.drawText('2. Fees and payment schedule', { x: 48, y: 342, size: 15, font: f.serifBold, color: INK });
  const tableX = 48;
  const tableW = 499;
  p2.drawRectangle({ x: tableX, y: 260, width: tableW, height: 52, color: rgb(0.93, 0.91, 0.87) });
  p2.drawText('MILESTONE', { x: 62, y: 294, size: 7.5, font: f.sansBold, color: MUTED });
  p2.drawText('DUE DATE', { x: 300, y: 294, size: 7.5, font: f.sansBold, color: MUTED });
  p2.drawText('AMOUNT', { x: 470, y: 294, size: 7.5, font: f.sansBold, color: MUTED });
  const rows = [
    ['Kickoff and discovery', '10 February 2027', '$1,850.00'],
    ['First complete draft', '24 March 2027', '$2,000.00'],
    ['Final files and handover', '30 April 2027', '$1,000.00'],
  ];
  rows.forEach(([a, b, c], i) => {
    const y = 276 - i * 24;
    p2.drawText(a, { x: 62, y, size: 9.8, font: f.sans, color: INK });
    p2.drawText(b, { x: 300, y, size: 9.8, font: f.sans, color: INK });
    p2.drawText(c, { x: 470, y, size: 9.8, font: f.sans, color: INK });
    p2.drawLine({
      start: { x: tableX, y: y - 8 },
      end: { x: tableX + tableW, y: y - 8 },
      thickness: 0.5,
      color: RULE,
    });
  });
  p2.drawText('Total project fee', { x: 300, y: 178, size: 10, font: f.sansBold, color: INK });
  p2.drawText('$4,850.00', { x: 470, y: 178, size: 10, font: f.sansBold, color: INK });
  p2.drawRectangle({ x: 48, y: 100, width: 499, height: 58, color: CREAM });
  p2.drawText('Payment terms: Net 30 from the invoice date.', {
    x: 62,
    y: 132,
    size: 10,
    font: f.sansBold,
    color: INK,
  });
  paragraph(
    p2,
    'Either party may end this agreement with 14 days written notice. Work completed up to that date is payable.',
    62,
    114,
    465,
    f.sans,
    8.8,
    MUTED,
    12.5,
  );

  // ---------------------------------------------------------------- Page 3
  const p3 = doc.addPage([W, H]);
  frame(p3, f, 'INVOICE  /  AT-2041');
  p3.drawText('Invoice', { x: 48, y: 708, size: 42, font: f.serif, color: INK });
  p3.drawText('AT-2041', { x: 436, y: 716, size: 12, font: f.sansBold, color: ORANGE });
  p3.drawText('Issued 12 March 2027', { x: 407, y: 700, size: 8.5, font: f.sans, color: MUTED });

  p3.drawText('FROM', { x: 48, y: 652, size: 7.5, font: f.sansBold, color: MUTED });
  paragraph(p3, 'Fieldnote Design Co.\n14 Harbour Lane\nBristol BS1 4QA', 48, 636, 190, f.sans, 9.5, INK, 14);
  p3.drawText('BILL TO', { x: 290, y: 652, size: 7.5, font: f.sansBold, color: MUTED });
  paragraph(p3, 'Northwind Ventures Ltd.\nAccounts Payable\n22 Corn Street, Bristol BS1 1HQ', 290, 636, 230, f.sans, 9.5, INK, 14);

  p3.drawRectangle({ x: 48, y: 540, width: 499, height: 34, color: INK });
  p3.drawText('DESCRIPTION', { x: 62, y: 552, size: 7.5, font: f.sansBold, color: PAPER });
  p3.drawText('QTY', { x: 353, y: 552, size: 7.5, font: f.sansBold, color: PAPER });
  p3.drawText('RATE', { x: 410, y: 552, size: 7.5, font: f.sansBold, color: PAPER });
  p3.drawText('AMOUNT', { x: 472, y: 552, size: 7.5, font: f.sansBold, color: PAPER });
  const items = [
    ['Kickoff and discovery', '1', '$1,850.00', '$1,850.00'],
    ['First complete draft', '1', '$2,000.00', '$2,000.00'],
    ['Final files and handover', '1', '$1,000.00', '$1,000.00'],
    ['Additional workshop day', '1', '$650.00', '$650.00'],
  ];
  items.forEach(([d, q, r, a], i) => {
    const y = 506 - i * 30;
    p3.drawText(d, { x: 62, y, size: 10, font: f.sans, color: INK });
    p3.drawText(q, { x: 357, y, size: 10, font: f.sans, color: INK });
    p3.drawText(r, { x: 410, y, size: 10, font: f.sans, color: INK });
    p3.drawText(a, { x: 472, y, size: 10, font: f.sans, color: INK });
    p3.drawLine({ start: { x: 48, y: y - 10 }, end: { x: 547, y: y - 10 }, thickness: 0.5, color: RULE });
  });

  p3.drawText('Subtotal', { x: 380, y: 326, size: 9.5, font: f.sans, color: MUTED });
  p3.drawText('$5,500.00', { x: 472, y: 326, size: 9.5, font: f.sans, color: INK });
  p3.drawText('Tax (0%)', { x: 380, y: 306, size: 9.5, font: f.sans, color: MUTED });
  p3.drawText('$0.00', { x: 472, y: 306, size: 9.5, font: f.sans, color: INK });
  p3.drawRectangle({ x: 356, y: 246, width: 191, height: 42, color: CREAM });
  p3.drawText('TOTAL DUE', { x: 368, y: 263, size: 9, font: f.sansBold, color: INK });
  p3.drawText('$5,500.00', { x: 460, y: 262, size: 13, font: f.sansBold, color: INK });

  p3.drawText('Payment details', { x: 48, y: 252, size: 11, font: f.serifBold, color: INK });
  paragraph(
    p3,
    'Due date: 11 April 2027 (Net 30).\nBank: Harbour Bank  /  Sort 04-00-75\nAccount: 1834 5520  /  Reference: AT-2041',
    48,
    234,
    280,
    f.sans,
    9,
    MUTED,
    14,
  );
  p3.drawRectangle({ x: 48, y: 92, width: 499, height: 64, color: INK });
  p3.drawText('Thank you for working with Fieldnote.', { x: 64, y: 130, size: 15, font: f.serifItalic, color: PAPER });
  p3.drawText('Questions about this invoice? hello@fieldnote.example', {
    x: 64,
    y: 108,
    size: 8.5,
    font: f.sans,
    color: rgb(0.82, 0.8, 0.77),
  });

  return doc.save({ useObjectStreams: true });
}
