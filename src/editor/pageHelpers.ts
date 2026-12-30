import type { DocState, FontKey, InsertMode, PdfTextSpan } from '../types';
import { canonicalToDisplay } from '../lib/geometry';

export const FONT_CSS: Record<FontKey, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  hand: 'var(--font-hand)',
};

export type MoveOrigin =
  | { x: number; y: number }
  | { x1: number; y1: number; x2: number; y2: number };

export type ImageFrameOrigin = { x: number; y: number; w: number; h: number; rotation: number };

export type DragState =
  | { kind: 'move'; id: string; start: [number, number]; before: DocState; moved: boolean; origin: MoveOrigin }
  | { kind: 'shape'; id: string; mode: InsertMode; start: [number, number] }
  | { kind: 'draw'; id: string }
  | {
      kind: 'resize-image';
      id: string;
      handleX: -1 | 1;
      handleY: -1 | 1;
      start: [number, number];
      before: DocState;
      moved: boolean;
      origin: ImageFrameOrigin;
    }
  | {
      kind: 'rotate-image';
      id: string;
      center: [number, number];
      startAngle: number;
      before: DocState;
      moved: boolean;
      origin: number;
    };

function bytesToHex(r: number, g: number, b: number): string {
  const to = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** Reads the original ink and paper colour of a text line from the rendered page. */
export function sampleLineColors(
  canvas: HTMLCanvasElement | null,
  span: PdfTextSpan,
  rotation: number,
  W: number,
  H: number,
  displayW: number,
  displayH: number,
): { color: string; background: string } {
  const fallback = { color: '#17191d', background: '#ffffff' };
  if (!canvas || !canvas.width || !canvas.height || typeof span.x !== 'number') return fallback;
  try {
    const [ax, ay] = canonicalToDisplay(span.x, span.y, rotation as 0 | 90 | 180 | 270, W, H);
    const [bx, by] = canonicalToDisplay(span.x + span.w, span.y + span.h, rotation as 0 | 90 | 180 | 270, W, H);
    const sx = canvas.width / Math.max(1, displayW);
    const sy = canvas.height / Math.max(1, displayH);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) * sx) - 1);
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) * sy) - 1);
    const x1 = Math.min(canvas.width, Math.ceil(Math.max(ax, bx) * sx) + 1);
    const y1 = Math.min(canvas.height, Math.ceil(Math.max(ay, by) * sy) + 1);
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 1 || h < 1) return fallback;
    const data = canvas.getContext('2d', { willReadFrequently: true })?.getImageData(x0, y0, w, h).data;
    if (!data) return fallback;

    // Quantise to find the dominant (background) and most contrasting (ink) colours.
    const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 160) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const cell = buckets.get(key);
      if (cell) {
        cell.n += 1;
        cell.r += r;
        cell.g += g;
        cell.b += b;
      } else {
        buckets.set(key, { n: 1, r, g, b });
      }
    }
    if (!buckets.size) return fallback;
    let bgBucket = { n: 0, r: 0, g: 0, b: 0 };
    for (const cell of buckets.values()) if (cell.n > bgBucket.n) bgBucket = cell;
    const bg = [bgBucket.r / bgBucket.n, bgBucket.g / bgBucket.n, bgBucket.b / bgBucket.n];
    let fgBucket = bgBucket;
    let best = 0;
    for (const cell of buckets.values()) {
      const r = cell.r / cell.n;
      const g = cell.g / cell.n;
      const b = cell.b / cell.n;
      const dist = (r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2;
      if (dist > best) {
        best = dist;
        fgBucket = cell;
      }
    }
    const background = bytesToHex(bg[0], bg[1], bg[2]);
    const color = best > 1400 ? bytesToHex(fgBucket.r / fgBucket.n, fgBucket.g / fgBucket.n, fgBucket.b / fgBucket.n) : '#17191d';
    return { color, background };
  } catch {
    return fallback;
  }
}

const MEASURE_FONT: Record<PdfTextSpan['font'], string> = {
  sans: '"Manrope Variable", Manrope, sans-serif',
  serif: '"Newsreader Variable", Newsreader, Georgia, serif',
  hand: '"Caveat", "Segoe Script", cursive',
};
let measureCtx: CanvasRenderingContext2D | null = null;

/** Estimates the single-line box width for rewritten text so it does not wrap while typing. */
export function estimateFittedWidth(text: string, fontSize: number, font: PdfTextSpan['font'], current: number, maxW: number): number {
  const longest = text
    .split('\n')
    .reduce((best, line) => (line.length > best.length ? line : best), '');
  let measured: number;
  try {
    measureCtx = measureCtx ?? document.createElement('canvas').getContext('2d');
    if (measureCtx) {
      measureCtx.font = `500 ${fontSize}px ${MEASURE_FONT[font]}`;
      measured = measureCtx.measureText(longest).width * 1.04 + 8;
    } else {
      measured = longest.length * fontSize * 0.58 + 5;
    }
  } catch {
    measured = longest.length * fontSize * 0.58 + 5;
  }
  return Math.min(Math.max(24, maxW), Math.max(current, Math.ceil(measured)));
}

