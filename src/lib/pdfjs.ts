import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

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
