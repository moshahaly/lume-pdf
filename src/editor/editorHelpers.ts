import type {
  FieldValues,
  FormFieldInfo,
  InsertMode,
  PageMeta,
  ToolId,
} from '../types';
import type { FormOverlayItem, PendingSignature } from './PageView';
import { PALETTE_TOOL_NAMES, TOOL_ORDER } from './EditorCore';

export async function readImageFile(file: File): Promise<PendingSignature> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
  const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('That image could not be opened.'));
    img.src = dataUrl;
  });
  if (!dims.width || !dims.height) throw new Error('That image has no visible size.');
  return { dataUrl, width: dims.width, height: dims.height };
}

export interface SearchMatch {
  id: string;
  position: number;
  before: string;
  match: string;
  after: string;
}

/** Finds up to 40 plain-text matches across the supplied pages. */
export function buildSearchMatches(
  pages: PageMeta[],
  queryText: string,
  textsByIndex: Record<number, string>,
): SearchMatch[] {
  const query = queryText.trim().toLowerCase();
  if (query.length < 2) return [];
  const out: SearchMatch[] = [];
  pages.forEach((meta, position) => {
    const text = (textsByIndex[meta.index] ?? '').replace(/\s+/g, ' ');
    if (!text) return;
    const lower = text.toLowerCase();
    let from = 0;
    while (out.length < 40) {
      const idx = lower.indexOf(query, from);
      if (idx < 0) break;
      const start = Math.max(0, idx - 38);
      const end = Math.min(text.length, idx + query.length + 54);
      out.push({
        id: `${meta.id}-${idx}`,
        position,
        before: `${start > 0 ? '…' : ''}${text.slice(start, idx)}`,
        match: text.slice(idx, idx + query.length),
        after: `${text.slice(idx + query.length, end)}${end < text.length ? '…' : ''}`,
      });
      from = idx + query.length;
    }
  });
  return out;
}

export interface PaletteCommand {
  label: string;
  hint: string;
  run: () => void;
}

/** Builds and filters the command palette entries for the editor. */
export function buildPaletteCommands(opts: {
  paletteQuery: string;
  currentPosition: number;
  setActiveTool: (tool: ToolId) => void;
  setPanelOpen: (open: boolean) => void;
  setInsertMode: (mode: InsertMode) => void;
  setEditingId: (id: string | null) => void;
  setSearchOpen: (open: boolean) => void;
  handleDownload: () => void;
  undo: () => void;
  redo: () => void;
  fitWidth: () => void;
  zoomBy: (delta: number) => void;
  addDate: () => void;
  jumpToPosition: (position: number) => void;
}): PaletteCommand[] {
  const {
    paletteQuery,
    currentPosition,
    setActiveTool,
    setPanelOpen,
    setInsertMode,
    setEditingId,
    setSearchOpen,
    handleDownload,
    undo,
    redo,
    fitWidth,
    zoomBy,
    addDate,
    jumpToPosition,
  } = opts;
  const list: PaletteCommand[] = [
    ...TOOL_ORDER.map((tool) => ({
      label: `Open ${PALETTE_TOOL_NAMES[tool]}`,
      hint: 'Tool',
      run: () => {
        setActiveTool(tool);
        setPanelOpen(true);
        setInsertMode('select');
        setEditingId(null);
      },
    })),
    { label: 'Download edited PDF', hint: 'Ctrl S', run: () => void handleDownload() },
    { label: 'Undo last change', hint: 'Ctrl Z', run: undo },
    { label: 'Redo change', hint: 'Ctrl Shift Z', run: redo },
    { label: 'Fit page width', hint: 'Zoom', run: fitWidth },
    { label: 'Zoom in', hint: '+', run: () => zoomBy(0.15) },
    { label: 'Zoom out', hint: '−', run: () => zoomBy(-0.15) },
    { label: 'Search this PDF', hint: 'Ctrl F', run: () => setSearchOpen(true) },
    { label: 'Add today’s date', hint: 'Sign', run: addDate },
    { label: 'Go to next page', hint: 'Page', run: () => jumpToPosition(currentPosition + 1) },
    { label: 'Go to previous page', hint: 'Page', run: () => jumpToPosition(currentPosition - 1) },
  ];
  const q = paletteQuery.trim().toLowerCase();
  if (!q) return list;
  return list.filter((command) => command.label.toLowerCase().includes(q));
}

/** Positions visible form-field previews for one page. */
export function buildFormOverlays(
  formInfo: FormFieldInfo[],
  fieldValues: FieldValues,
  meta: PageMeta,
  showEmpty: boolean,
): FormOverlayItem[] {
  if (!formInfo.length) return [];
  const items: FormOverlayItem[] = [];
  for (const field of formInfo) {
    if (field.pageIndex !== meta.index || !field.rect) continue;
    const rect = field.rect;
    const raw = fieldValues[field.name];
    const value = typeof raw === 'undefined' ? field.value : raw;
    const checked = field.kind === 'checkbox' && Boolean(value);
    const text = field.kind === 'checkbox' ? '' : typeof value === 'string' ? value : '';
    if (!showEmpty && !text && !checked) continue;
    items.push({
      key: field.name,
      x: rect.x,
      y: meta.baseHeight - (rect.y + rect.height),
      w: rect.width,
      h: rect.height,
      kind: field.kind,
      text,
      checked,
      active: showEmpty,
    });
  }
  return items;
}

