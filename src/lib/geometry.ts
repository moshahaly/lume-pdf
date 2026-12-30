import type { Rotation } from '../types';

export function normRotation(value: number): Rotation {
  const n = ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  return n as Rotation;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function pageDisplaySize(
  baseWidth: number,
  baseHeight: number,
  rotation: Rotation,
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: baseHeight, height: baseWidth }
    : { width: baseWidth, height: baseHeight };
}

/** Canonical (unrotated, top-left origin) → displayed (rotated, top-left origin). */
export function canonicalToDisplay(
  u: number,
  v: number,
  rotation: Rotation,
  baseWidth: number,
  baseHeight: number,
): [number, number] {
  switch (rotation) {
    case 90:
      return [baseHeight - v, u];
    case 180:
      return [baseWidth - u, baseHeight - v];
    case 270:
      return [v, baseWidth - u];
    default:
      return [u, v];
  }
}

/** Displayed (rotated) → canonical (unrotated). */
export function displayToCanonical(
  x: number,
  y: number,
  rotation: Rotation,
  baseWidth: number,
  baseHeight: number,
): [number, number] {
  switch (rotation) {
    case 90:
      return [y, baseHeight - x];
    case 180:
      return [baseWidth - x, baseHeight - y];
    case 270:
      return [baseWidth - y, x];
    default:
      return [x, y];
  }
}

/** CSS transform that maps the canonical annotation plane onto the displayed page. */
export function planeTransform(
  rotation: Rotation,
  baseWidth: number,
  baseHeight: number,
  zoom: number,
): string {
  switch (rotation) {
    case 90:
      return `translate(${baseHeight * zoom}px, 0px) rotate(90deg)`;
    case 180:
      return `translate(${baseWidth * zoom}px, ${baseHeight * zoom}px) rotate(180deg)`;
    case 270:
      return `translate(0px, ${baseWidth * zoom}px) rotate(270deg)`;
    default:
      return 'none';
  }
}

export function hexToRgb01(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb01(hex);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function baseName(filename: string): string {
  return filename.replace(/\.pdf$/i, '') || 'document';
}

export function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  if (/password/i.test(raw) && /(encrypt|protect|password)/i.test(raw)) {
    return 'This PDF is password-protected. Unlock it in another app first, then open it here.';
  }
  if (/Invalid PDF|No PDF header|Failed to parse/i.test(raw)) {
    return 'That file does not look like a valid PDF.';
  }
  return raw.length > 180 ? `${raw.slice(0, 177)}…` : raw;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mime = 'application/pdf',
): void {
  const copy = bytes.slice();
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: mime });
  downloadBlob(blob, filename);
}

export async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Parses "1-3, 5, 8" into zero-based page positions, kept in page order. */
export function parsePageSelection(input: string, total: number): number[] {
  const picked = new Set<number>();
  for (const part of input.split(',')) {
    const chunk = part.trim();
    if (!chunk) continue;
    const range = chunk.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (let n = lo; n <= hi; n += 1) {
        if (n >= 1 && n <= total) picked.add(n - 1);
      }
    } else if (/^\d+$/.test(chunk)) {
      const n = Number(chunk);
      if (n >= 1 && n <= total) picked.add(n - 1);
    }
  }
  return [...picked].sort((a, b) => a - b);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
