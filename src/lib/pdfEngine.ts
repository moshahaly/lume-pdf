import * as pdfLib from 'pdf-lib';
import {
  BlendMode,
  degrees,
  LineCapStyle,
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFForm,
  PDFImage,
  PDFRadioGroup,
  PDFTextField,
  rgb,
} from 'pdf-lib';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import fontkit from '@pdf-lib/fontkit';
import { configure, lock } from 'pdf-lib-encrypt';
import manropeUrl from '../assets/fonts/Manrope.ttf?url';
import newsreaderUrl from '../assets/fonts/Newsreader.ttf?url';
import caveatUrl from '../assets/fonts/Caveat.ttf?url';
import type {
  Annot,
  DocState,
  FieldValues,
  FontKey,
  FormFieldInfo,
  PageMeta,
  PdfTextSpan,
} from '../types';
import {
  canonicalToDisplay,
  hexToRgb01,
  normRotation,
  pageDisplaySize,
} from './geometry';
import { extractPdfTextSpans, pdfjsLib, textContentToString } from './pdfjs';

configure(pdfLib);

const FONT_URLS: Record<FontKey, string> = {
  sans: manropeUrl,
  serif: newsreaderUrl,
  hand: caveatUrl,
};

const fontBytes = new Map<FontKey, ArrayBuffer>();

async function getFontBytes(key: FontKey): Promise<ArrayBuffer> {
  const cached = fontBytes.get(key);
  if (cached) return cached;
  const res = await fetch(FONT_URLS[key]);
  if (!res.ok) throw new Error(`Could not load the ${key} font.`);
  const buf = await res.arrayBuffer();
  fontBytes.set(key, buf);
  return buf;
}

export interface LoadedPdf {
  pdf: PDFDocumentProxy;
  pages: PageMeta[];
  texts: Record<number, string>;
  textSpans: Record<number, PdfTextSpan[]>;
}

/** Loads a PDF into pdf.js and extracts metadata and plain text for every page. */
export async function loadPdf(bytes: Uint8Array): Promise<LoadedPdf> {
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  const pages: PageMeta[] = [];
  const texts: Record<number, string> = {};
  const textSpans: Record<number, PdfTextSpan[]> = {};

  for (let i = 0; i < pdf.numPages; i += 1) {
    const page = await pdf.getPage(i + 1);
    const [x1, y1, x2, y2] = page.view;
    const baseWidth = Math.abs(x2 - x1) || page.view[2] || 612;
    const baseHeight = Math.abs(y2 - y1) || page.view[3] || 792;
    pages.push({
      id: `page-${i}-${Math.random().toString(36).slice(2, 8)}`,
      index: i,
      baseWidth,
      baseHeight,
      rotation: normRotation(page.rotate),
    });
    try {
      const content = await page.getTextContent();
      texts[i] = textContentToString(content);
      textSpans[i] = extractPdfTextSpans(content, i, page.view, baseWidth);
    } catch {
      texts[i] = '';
      textSpans[i] = [];
    }
  }

  return { pdf, pages, texts, textSpans };
}

/** Merges one or more PDFs onto the end of an existing PDF. Returns new bytes. */
export async function mergePdfBytes(base: Uint8Array, additions: Uint8Array[]): Promise<Uint8Array> {
  const out = await PDFDocument.load(base, { ignoreEncryption: true });
  for (const add of additions) {
    const src = await PDFDocument.load(add, { ignoreEncryption: true });
    const copied = await out.copyPages(src, src.getPageIndices());
    for (const page of copied) out.addPage(page);
  }
  out.setProducer('Lume PDF');
  return out.save({ useObjectStreams: true });
}

export interface RasterUpload {
  bytes: Uint8Array;
  type: string;
}

/** Creates a PDF from images, or appends the images as pages to an existing PDF. */
export async function addImagesToPdf(
  base: Uint8Array | null,
  images: RasterUpload[],
): Promise<Uint8Array> {
  const out = base
    ? await PDFDocument.load(base, { ignoreEncryption: true })
    : await PDFDocument.create();
  const maxW = 595.28;
  const maxH = 841.89;

  for (const file of images) {
    const embedded =
      file.type === 'image/png'
        ? await out.embedPng(file.bytes)
        : await out.embedJpg(file.bytes);
    const fit = Math.min(1, maxW / embedded.width, maxH / embedded.height);
    const width = embedded.width * fit;
    const height = embedded.height * fit;
    const page = out.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
  }
  out.setProducer('Lume PDF');
  return out.save({ useObjectStreams: true });
}

function displayToPdfY(canonicalY: number, pageHeight: number): number {
  return pageHeight - canonicalY;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const paragraphs = (text || ' ').replace(/\r/g, '').split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          current = candidate;
        } else {
          // A single word wider than the box: hard-break it.
          let chunk = '';
          for (const char of word) {
            if (font.widthOfTextAtSize(chunk + char, size) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = char;
            } else {
              chunk += char;
            }
          }
          current = chunk;
        }
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [' '];
}

function dataUrlToImage(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } {
  const [head, body] = dataUrl.split(',');
  const binary = atob(body ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const type = /image\/jpe?g/i.test(head) ? 'jpg' : 'png';
  return { bytes, type };
}

async function drawAnnotsOnPage(
  page: pdfLib.PDFPage,
  pageHeight: number,
  annots: Annot[],
  fonts: Partial<Record<FontKey, PDFFont>>,
  out: PDFDocument,
  imageCache: Map<string, PDFImage>,
): Promise<void> {
  for (const annot of annots) {
    if (annot.type === 'redact') continue;

    if (annot.type === 'highlight') {
      const [r, g, b] = hexToRgb01(annot.color);
      page.drawRectangle({
        x: annot.x,
        y: displayToPdfY(annot.y + annot.h, pageHeight),
        width: annot.w,
        height: annot.h,
        color: rgb(r, g, b),
        opacity: annot.opacity,
        blendMode: BlendMode.Multiply,
        borderWidth: 0,
      });
      continue;
    }

    if (annot.type === 'pdftext') {
      const font = fonts[annot.font];
      const top = annot.baseline - annot.ascent * annot.fontSize;
      const boxH = (annot.ascent - annot.descent) * annot.fontSize;
      const [br, bg, bb] = hexToRgb01(annot.background);
      // Cover the original line, then draw the replacement on the same baseline.
      page.drawRectangle({
        x: annot.x - 0.7,
        y: displayToPdfY(top + boxH + 0.7, pageHeight),
        width: annot.w + 1.4,
        height: boxH + 1.4,
        color: rgb(br, bg, bb),
        borderWidth: 0,
      });
      if (!font || !annot.text) continue;
      const [r, g, b] = hexToRgb01(annot.color);
      const size = Math.max(5, annot.fontSize);
      const lines = wrapText(annot.text, font, size, Math.max(12, annot.w));
      const lineHeight = size * 1.28;
      lines.forEach((line, i) => {
        if (!line) return;
        page.drawText(line, {
          x: annot.x,
          y: pageHeight - annot.baseline - i * lineHeight,
          size,
          font,
          color: rgb(r, g, b),
          lineHeight,
        });
      });
      continue;
    }

    if (annot.type === 'text') {
      const font = fonts[annot.font];
      if (!font) continue;
      const [r, g, b] = hexToRgb01(annot.color);
      const size = Math.max(5, annot.fontSize);
      const lines = wrapText(annot.text, font, size, Math.max(12, annot.w));
      const lineHeight = size * 1.28;
      lines.forEach((line, i) => {
        if (!line) return;
        page.drawText(line, {
          x: annot.x + 1,
          y: displayToPdfY(annot.y + size + i * lineHeight, pageHeight),
          size,
          font,
          color: rgb(r, g, b),
          lineHeight,
        });
      });
      continue;
    }

    if (annot.type === 'note') {
      const font = fonts.sans;
      if (!font) continue;
      const [r, g, b] = hexToRgb01('#f4b740');
      const [tr, tg, tb] = hexToRgb01('#33240a');
      page.drawRectangle({
        x: annot.x,
        y: displayToPdfY(annot.y + annot.h, pageHeight),
        width: annot.w,
        height: annot.h,
        color: rgb(r, g, b),
        opacity: 0.94,
        borderColor: rgb(0.82, 0.6, 0.16),
        borderWidth: 0.7,
      });
      const size = 9.5;
      const lineHeight = size * 1.32;
      const lines = wrapText(annot.text || 'Note', font, size, Math.max(16, annot.w - 16));
      const maxLines = Math.max(1, Math.floor((annot.h - 12) / lineHeight));
      lines.slice(0, maxLines).forEach((line, i) => {
        if (!line) return;
        page.drawText(line, {
          x: annot.x + 8,
          y: displayToPdfY(annot.y + 10 + size + i * lineHeight, pageHeight),
          size,
          font,
          color: rgb(tr, tg, tb),
          lineHeight,
        });
      });
      continue;
    }

    if (annot.type === 'shape') {
      const [sr, sg, sb] = hexToRgb01(annot.stroke);
      const [fr, fg, fb] = annot.fill ? hexToRgb01(annot.fill) : [0, 0, 0];
      const common = {
        borderColor: rgb(sr, sg, sb),
        borderWidth: annot.strokeWidth,
        borderOpacity: annot.opacity,
        opacity: annot.opacity,
      };
      if (annot.shape === 'ellipse') {
        page.drawEllipse({
          x: annot.x + annot.w / 2,
          y: displayToPdfY(annot.y + annot.h / 2, pageHeight),
          xScale: Math.max(0.5, annot.w / 2),
          yScale: Math.max(0.5, annot.h / 2),
          ...common,
          ...(annot.fill ? { color: rgb(fr, fg, fb) } : {}),
        });
      } else {
        page.drawRectangle({
          x: annot.x,
          y: displayToPdfY(annot.y + annot.h, pageHeight),
          width: annot.w,
          height: annot.h,
          ...common,
          ...(annot.fill ? { color: rgb(fr, fg, fb) } : {}),
        });
      }
      continue;
    }

    if (annot.type === 'line') {
      const [r, g, b] = hexToRgb01(annot.stroke);
      const p1 = { x: annot.x1, y: displayToPdfY(annot.y1, pageHeight) };
      const p2 = { x: annot.x2, y: displayToPdfY(annot.y2, pageHeight) };
      page.drawLine({
        start: p1,
        end: p2,
        thickness: annot.strokeWidth,
        color: rgb(r, g, b),
        opacity: annot.opacity,
        lineCap: LineCapStyle.Round,
      });
      if (annot.shape === 'arrow') {
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const head = Math.max(9, annot.strokeWidth * 3.4);
        for (const offset of [Math.PI * 0.82, -Math.PI * 0.82]) {
          page.drawLine({
            start: p2,
            end: {
              x: p2.x + Math.cos(angle + offset) * head,
              y: p2.y + Math.sin(angle + offset) * head,
            },
            thickness: annot.strokeWidth,
            color: rgb(r, g, b),
            opacity: annot.opacity,
            lineCap: LineCapStyle.Round,
          });
        }
      }
      continue;
    }

    if (annot.type === 'draw') {
      if (annot.points.length < 2) continue;
      const [r, g, b] = hexToRgb01(annot.color);
      for (let i = 1; i < annot.points.length; i += 1) {
        const a = annot.points[i - 1];
        const c = annot.points[i];
        page.drawLine({
          start: { x: a[0], y: displayToPdfY(a[1], pageHeight) },
          end: { x: c[0], y: displayToPdfY(c[1], pageHeight) },
          thickness: annot.width,
          color: rgb(r, g, b),
          opacity: annot.opacity,
          lineCap: LineCapStyle.Round,
        });
      }
      continue;
    }

    if (annot.type === 'image') {
      let embedded = imageCache.get(annot.dataUrl);
      if (!embedded) {
        const img = dataUrlToImage(annot.dataUrl);
        embedded =
          img.type === 'jpg' ? await out.embedJpg(img.bytes) : await out.embedPng(img.bytes);
        imageCache.set(annot.dataUrl, embedded);
      }
      const rotation = annot.rotation ?? 0;
      const flipH = annot.flipH ? -1 : 1;
      const flipV = annot.flipV ? -1 : 1;
      if (!rotation && flipH === 1 && flipV === 1) {
        page.drawImage(embedded, {
          x: annot.x,
          y: displayToPdfY(annot.y + annot.h, pageHeight),
          width: annot.w,
          height: annot.h,
          opacity: annot.opacity,
        });
        continue;
      }
      // Rotate around the image centre and mirror around that same centre.
      const theta = (-rotation * Math.PI) / 180; // CSS clockwise → PDF counter-clockwise
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const cx = annot.x + annot.w / 2;
      const cy = pageHeight - (annot.y + annot.h / 2);
      const sx = flipH * annot.w;
      const sy = flipV * annot.h;
      const originX = cx - (cos * (sx / 2) - sin * (sy / 2));
      const originY = cy - (sin * (sx / 2) + cos * (sy / 2));
      page.drawImage(embedded, {
        x: originX,
        y: originY,
        width: sx,
        height: sy,
        rotate: degrees(-rotation),
        opacity: annot.opacity,
      });
    }
  }
}

function refKey(ref: unknown): string {
  const r = ref as { objectNumber?: number; generationNumber?: number } | undefined;
  if (!r || typeof r.objectNumber !== 'number') return '';
  return `${r.objectNumber}:${r.generationNumber ?? 0}`;
}

/** Reads fillable form fields and their widget positions from a PDF. */
export async function getFormInfo(bytes: Uint8Array): Promise<FormFieldInfo[]> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    return [];
  }
  const form = doc.getForm();
  const fields = form.getFields();
  if (!fields.length) return [];

  const pages = doc.getPages();
  const pageIndexByRef = new Map<string, number>();
  pages.forEach((page, index) => pageIndexByRef.set(refKey(page.ref), index));

  const infos: FormFieldInfo[] = [];
  for (const field of fields) {
    let kind: FormFieldInfo['kind'] = 'other';
    let value: string | boolean = '';
    let options: string[] = [];

    if (field instanceof PDFTextField) {
      kind = 'text';
      value = field.getText() ?? '';
    } else if (field instanceof PDFCheckBox) {
      kind = 'checkbox';
      value = field.isChecked();
    } else if (field instanceof PDFDropdown) {
      kind = 'dropdown';
      options = field.getOptions();
      value = field.getSelected()[0] ?? '';
    } else if (field instanceof PDFRadioGroup) {
      kind = 'radio';
      options = field.getOptions();
      value = field.getSelected() ?? '';
    }

    let pageIndex: number | null = null;
    let rect: FormFieldInfo['rect'] = null;
    try {
      const widget = field.acroField.getWidgets()[0];
      if (widget) {
        const r = widget.getRectangle();
        rect = { x: r.x, y: r.y, width: r.width, height: r.height };
        pageIndex = pageIndexByRef.get(refKey(widget.P())) ?? null;
      }
    } catch {
      // Leave page position empty if the widget cannot be read.
    }
    infos.push({ name: field.getName(), kind, value, options, pageIndex, rect });
  }
  return infos;
}

function applyFieldValues(form: PDFForm, infos: FormFieldInfo[], values: FieldValues): void {
  const fields = form.getFields();
  for (const info of infos) {
    const value = values[info.name];
    if (typeof value === 'undefined') continue;
    const field = fields.find((f) => f.getName() === info.name);
    if (!field) continue;
    try {
      if (field instanceof PDFTextField && typeof value === 'string') {
        field.setText(value || undefined);
      } else if (field instanceof PDFCheckBox && typeof value === 'boolean') {
        if (value) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown && typeof value === 'string') {
        if (value) field.select(value);
        else field.clear();
      } else if (field instanceof PDFRadioGroup && typeof value === 'string' && value) {
        field.select(value);
      }
    } catch (error) {
      console.warn(`Could not fill field "${info.name}"`, error);
    }
  }
}

export interface BuildPdfArgs {
  bytes: Uint8Array;
  state: DocState;
  fieldValues?: FieldValues;
  formInfo?: FormFieldInfo[];
}

export interface BuildPdfResult {
  bytes: Uint8Array;
  structurePreserved: boolean;
}

/**
 * Builds the edited PDF: page order and rotations, vector edits, annotations,
 * and filled form values. When pages are unchanged, the source document is
 * edited in place so interactive form fields survive.
 */
export async function buildEditedPdf({
  bytes,
  state,
  fieldValues,
  formInfo,
}: BuildPdfArgs): Promise<BuildPdfResult> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const srcCount = src.getPageCount();
  const structurePreserved =
    state.pages.length === srcCount &&
    state.pages.every(
      (meta, i) => meta.index === i && meta.rotation === normRotation(src.getPage(i).getRotation().angle),
    );

  let out: PDFDocument;
  const targetPages: pdfLib.PDFPage[] = [];

  if (structurePreserved) {
    out = src;
    targetPages.push(...src.getPages());
  } else {
    out = await PDFDocument.create();
    for (const meta of state.pages) {
      const [copied] = await out.copyPages(src, [meta.index]);
      copied.setRotation(degrees(meta.rotation));
      out.addPage(copied);
      targetPages.push(copied);
    }
  }

  if (fieldValues && formInfo?.length) {
    try {
      applyFieldValues(out.getForm(), formInfo, fieldValues);
    } catch (error) {
      console.warn('Form filling skipped', error);
    }
  }

  const hasText = state.annots.some((a) => a.type === 'text' || a.type === 'pdftext' || a.type === 'note');
  const fonts: Partial<Record<FontKey, PDFFont>> = {};
  if (hasText) {
    out.registerFontkit(fontkit);
    const keys = new Set<FontKey>();
    for (const a of state.annots) {
      if (a.type === 'text' || a.type === 'pdftext') keys.add(a.font);
      if (a.type === 'note') keys.add('sans');
    }
    await Promise.all(
      [...keys].map(async (key) => {
        const buf = await getFontBytes(key);
        fonts[key] = await out.embedFont(buf, { subset: true });
      }),
    );
  }

  const imageCache = new Map<string, PDFImage>();
  for (let i = 0; i < state.pages.length; i += 1) {
    const meta = state.pages[i];
    const page = targetPages[i];
    if (!page) continue;
    const annots = state.annots.filter((a) => a.pageId === meta.id);
    if (!annots.length) continue;
    try {
      await drawAnnotsOnPage(page, meta.baseHeight, annots, fonts, out, imageCache);
    } catch (error) {
      console.warn('Could not draw annotations on page', i + 1, error);
    }
  }

  out.setProducer('Lume PDF');
  out.setCreator('Lume PDF');
  const saved = await out.save({ useObjectStreams: true });
  return { bytes: saved, structurePreserved };
}

interface RasterizeOptions {
  scale: number;
  format: 'jpg' | 'png';
  quality: number;
  /** Redaction boxes per output page position. */
  redactionsByPage?: Array<{ meta: PageMeta; boxes: Array<{ x: number; y: number; w: number; h: number }> }>;
}

/**
 * Flattens every page to an image. Used by compression and by redaction
 * (where drawing black boxes over pixels permanently removes hidden content).
 */
export async function rasterizePdf(
  pdfBytes: Uint8Array,
  { scale, format, quality, redactionsByPage }: RasterizeOptions,
): Promise<Uint8Array> {
  const source = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
  const out = await PDFDocument.create();

  try {
    for (let i = 1; i <= source.numPages; i += 1) {
      const page = await source.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available in this browser.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;

      const boxes = redactionsByPage?.[i - 1];
      if (boxes) {
        const { meta } = boxes;
        for (const box of boxes.boxes) {
          const a = canonicalToDisplay(box.x, box.y, meta.rotation, meta.baseWidth, meta.baseHeight);
          const b = canonicalToDisplay(
            box.x + box.w,
            box.y + box.h,
            meta.rotation,
            meta.baseWidth,
            meta.baseHeight,
          );
          const x = Math.min(a[0], b[0]) * scale;
          const y = Math.min(a[1], b[1]) * scale;
          const w = Math.abs(b[0] - a[0]) * scale;
          const h = Math.abs(b[1] - a[1]) * scale;
          ctx.fillStyle = '#000000';
          ctx.fillRect(x, y, w, h);
        }
      }

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, format === 'png' ? 'image/png' : 'image/jpeg', quality),
      );
      if (!blob) throw new Error('Could not encode a page image.');
      const imgBytes = new Uint8Array(await blob.arrayBuffer());
      const embedded =
        format === 'png' ? await out.embedPng(imgBytes) : await out.embedJpg(imgBytes);
      const width = viewport.width / scale;
      const height = viewport.height / scale;
      const outPage = out.addPage([width, height]);
      outPage.drawImage(embedded, { x: 0, y: 0, width, height });
      page.cleanup();
    }
  } finally {
    await source.cleanup();
  }

  out.setProducer('Lume PDF');
  out.setCreator('Lume PDF');
  return out.save({ useObjectStreams: true });
}

/** Renders pages with redactions and flattens the document to remove hidden content. */
export async function burnRedactions(
  baseBytes: Uint8Array,
  state: DocState,
): Promise<Uint8Array> {
  const redactions = state.annots.filter((a) => a.type === 'redact');
  if (!redactions.length) return baseBytes;

  const redactionsByPage = state.pages.map((meta) => ({
    meta,
    boxes: redactions
      .filter((r) => r.pageId === meta.id)
      .map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
  }));
  return rasterizePdf(baseBytes, {
    scale: 1.7,
    format: 'jpg',
    quality: 0.93,
    redactionsByPage,
  });
}

/** Applies AES-256 password protection using the Web Crypto API. */
export async function protectPdf(pdfBytes: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) return pdfBytes;
  return lock(pdfBytes, password);
}

export async function extractPdfText(pdfBytes: Uint8Array): Promise<string[]> {
  const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
  try {
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(textContentToString(content));
    }
    return pages;
  } finally {
    await pdf.cleanup();
  }
}

export async function renderPdfPageCanvas(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  rotationOverride?: number,
): Promise<HTMLCanvasElement> {
  const page: PDFPageProxy = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({
    scale,
    ...(typeof rotationOverride === 'number' ? { rotation: rotationOverride } : {}),
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}

export interface ExportedImage {
  name: string;
  blob: Blob;
}

export async function exportPageImages(
  pdfBytes: Uint8Array,
  format: 'png' | 'jpg',
  scale = 2,
  quality = 0.92,
): Promise<ExportedImage[]> {
  const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
  const results: ExportedImage[] = [];
  try {
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const canvas = await renderPdfPageCanvas(pdf, i, scale);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, format === 'png' ? 'image/png' : 'image/jpeg', quality),
      );
      if (!blob) throw new Error('Could not encode the page image.');
      results.push({ name: `page-${String(i).padStart(2, '0')}.${format}`, blob });
    }
  } finally {
    await pdf.cleanup();
  }
  return results;
}

export function pageDimensionsJson(pages: PageMeta[]): string {
  return pages
    .map((p) => {
      const d = pageDisplaySize(p.baseWidth, p.baseHeight, p.rotation);
      return `${Math.round(d.width)}×${Math.round(d.height)}`;
    })
    .join(', ');
}
