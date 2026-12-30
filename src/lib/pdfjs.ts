import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { FontKey, PdfTextSpan } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export { pdfjsLib };

/** Text content → readable plain text. Keeps line breaks reported by the PDF. */
export function textContentToString(content: { items: unknown[] }): string {
  let out = '';
  for (const raw of content.items) {
    const item = raw as { str?: string; hasEOL?: boolean };
    if (typeof item.str === 'string') {
      out += item.str;
      if (item.hasEOL) out += '\n';
    }
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}


interface RawPdfTextItem {
  str?: string;
  dir?: string;
  width?: number;
  height?: number;
  transform?: number[];
  fontName?: string;
  hasEOL?: boolean;
}

interface RawPdfTextStyle {
  fontFamily?: string;
  ascent?: number;
  descent?: number;
  vertical?: boolean;
}

function inferPdfFont(family: string | undefined): FontKey {
  const name = (family ?? '').toLowerCase();
  if (/caveat|hand|script|cursive|comic|brush|marker|signature/.test(name)) return 'hand';
  if (/sans|helvetica|arial|manrope|inter|roboto|open ?sans|lato|verdana|calibri|segoe|futura|gill/.test(name)) {
    return 'sans';
  }
  if (/serif|times|georgia|garamond|newsreader|playfair|merriweather|roman|cambria|palatino|book|baskerville/.test(name)) {
    return 'serif';
  }
  return 'sans';
}

/**
 * Turns a PDF.js text content object into stable, clickable text lines in the
 * canonical (unrotated, top-left origin) page space used by annotations.
 */
export function extractPdfTextSpans(
  content: { items: unknown[]; styles?: Record<string, RawPdfTextStyle> },
  pageIndex: number,
  view: number[],
  pageWidth: number,
): PdfTextSpan[] {
  const [vx1, vy1, vx2, vy2] = view;
  const minX = Math.min(vx1, vx2);
  const maxY = Math.max(vy1, vy2);
  const minY = Math.min(vy1, vy2);
  const styles = content.styles ?? {};
  const spans: Array<PdfTextSpan & { fontName: string; endedLine: boolean }> = [];
  let previous: (PdfTextSpan & { fontName: string; endedLine: boolean }) | null = null;

  for (const raw of content.items) {
    const item = raw as RawPdfTextItem;
    if (typeof item.str !== 'string' || !item.str.trim() || !item.transform) {
      previous = null;
      continue;
    }
    const style = item.fontName ? styles[item.fontName] : undefined;
    if (style?.vertical) {
      previous = null;
      continue;
    }
    const [a, b, c, d, e, f] = item.transform;
    // Skip rotated or vertical runs; they cannot be replaced safely as a horizontal line.
    if (Math.abs(b) > 0.02 || Math.abs(c) > 0.02 || Math.abs(d) < 0.5) {
      previous = null;
      continue;
    }
    const fontSize = Math.max(5, Math.hypot(c, d) || Math.abs(d) || item.height || 10);
    const ascent = style?.ascent && style.ascent > 0.3 ? Math.min(1.2, style.ascent) : 0.75;
    const descent = style?.descent && style.descent < 0 ? Math.max(-0.5, style.descent) : -0.22;
    const width = Math.max(1, Number(item.width) || Math.abs(a) * item.str.length * 0.5);
    const x = e - minX;
    const baseline = maxY - f;
    const text = item.str.replace(/\u00a0/g, ' ').trim();
    if (!text) continue;

    // Keep only text that sits on the page (with a little tolerance for glyph bearings).
    if (x + width < 0 || x > pageWidth || baseline < minY || baseline > maxY + 2) {
      previous = null;
      continue;
    }

    const fontName = item.fontName ?? '';
    const font = inferPdfFont(style?.fontFamily);
    const gap = previous ? x - (previous.x + previous.w) : Infinity;
    const sameStyle =
      previous !== null &&
      !previous.endedLine &&
      previous.fontName === fontName &&
      Math.abs(previous.baseline - baseline) < 0.9 &&
      Math.abs(previous.fontSize - fontSize) < 0.35 &&
      gap > -1.5 &&
      gap < fontSize * 0.65;

    if (sameStyle && previous) {
      const needsSpace = gap > fontSize * 0.16 && !/\s$/.test(previous.text) && !/^\s/.test(text);
      previous.text = `${previous.text}${needsSpace ? ' ' : ''}${text}`;
      previous.w = Math.max(previous.w, x + width - previous.x);
      previous.endedLine = Boolean(item.hasEOL);
      previous.font = font;
      continue;
    }

    const span: PdfTextSpan & { fontName: string; endedLine: boolean } = {
      id: `pdftext-${pageIndex}-${spans.length}`,
      text,
      x,
      y: baseline + descent * fontSize,
      w: width,
      h: fontSize,
      baseline,
      fontSize,
      font,
      ascent,
      descent,
      fontName,
      endedLine: Boolean(item.hasEOL),
    };
    spans.push(span);
    previous = span;
  }

  // Round coordinates so stored edits stay compact and comparisons are stable.
  return spans.map(({ fontName: _fontName, endedLine: _endedLine, ...span }) => ({
    ...span,
    x: Math.round(span.x * 100) / 100,
    y: Math.round(span.y * 100) / 100,
    w: Math.round(span.w * 100) / 100,
    h: Math.round(span.h * 100) / 100,
    baseline: Math.round(span.baseline * 100) / 100,
    fontSize: Math.round(span.fontSize * 100) / 100,
  }));
}
