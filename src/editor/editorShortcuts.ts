import type { RefObject } from 'react';
import type { Annot, InsertMode, PageMeta } from '../types';
import { clamp, pageDisplaySize, uid } from '../lib/geometry';
import { isTypingTarget } from './EditorCore';

export interface EditorShortcutContext {
  paletteOpen: boolean;
  searchOpen: boolean;
  insertMode: InsertMode;
  selectedId: string | null;
  editingId: string | null;
  currentPosition: number;
  closePalette: () => void;
  openPalette: () => void;
  handleDownload: () => void | Promise<void>;
  undo: () => void;
  redo: () => void;
  deleteAnnot: (id: string) => void;
  updateAnnot: (id: string, patch: Partial<Annot>, history?: boolean) => void;
  jumpToPosition: (position: number, smooth?: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setEditingId: (id: string | null) => void;
  setInsertMode: (mode: InsertMode) => void;
  setSelectedId: (id: string | null) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  getAnnot: (id: string) => Annot | undefined;
}

/** Global editor shortcuts: palette, search, save, undo/redo, delete, escape, nudges, next page. */
export function handleEditorKeyDown(event: KeyboardEvent, ctx: EditorShortcutContext): void {
  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  const {
    paletteOpen,
    searchOpen,
    insertMode,
    selectedId,
    editingId,
    currentPosition,
    closePalette,
    openPalette,
    handleDownload,
    undo,
    redo,
    deleteAnnot,
    updateAnnot,
    jumpToPosition,
    setSearchOpen,
    setSearchQuery,
    setEditingId,
    setInsertMode,
    setSelectedId,
    searchInputRef,
    getAnnot,
  } = ctx;

  if (mod && key === 'k') {
    event.preventDefault();
    if (paletteOpen) closePalette();
    else openPalette();
    return;
  }
  if (mod && key === 'f') {
    event.preventDefault();
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 30);
    return;
  }
  if (mod && key === 's') {
    event.preventDefault();
    if (!paletteOpen) void handleDownload();
    return;
  }
  if (paletteOpen) return;
  if (isTypingTarget(event.target)) return;

  if (mod && key === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && key === 'y') {
    event.preventDefault();
    redo();
    return;
  }
  if ((key === 'delete' || key === 'backspace') && selectedId && !editingId) {
    event.preventDefault();
    deleteAnnot(selectedId);
    return;
  }
  if (key === 'escape') {
    if (searchOpen) {
      setSearchOpen(false);
      setSearchQuery('');
    } else if (editingId) {
      setEditingId(null);
    } else if (insertMode !== 'select') {
      setInsertMode('select');
    } else if (selectedId) {
      setSelectedId(null);
    }
    return;
  }
  if (
    insertMode === 'select' &&
    selectedId &&
    !editingId &&
    (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown')
  ) {
    const annot = getAnnot(selectedId);
    if (!annot) return;
    if (annot.type === 'draw') return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
    const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
    if (annot.type === 'line') {
      updateAnnot(
        selectedId,
        { x1: annot.x1 + dx, x2: annot.x2 + dx, y1: annot.y1 + dy, y2: annot.y2 + dy } as Partial<Annot>,
        true,
      );
    } else {
      updateAnnot(selectedId, { x: annot.x + dx, y: annot.y + dy } as Partial<Annot>, true);
    }
    return;
  }
  if (!mod && key === 'g') {
    jumpToPosition(currentPosition + (event.shiftKey ? -1 : 1));
  }
}

/** Creates today's date text box near the top-right of the current page. */
export function createDateAnnot(pages: PageMeta[], currentPosition: number): Annot | null {
  const meta = pages[clamp(currentPosition, 0, pages.length - 1)];
  if (!meta) return null;
  const display = pageDisplaySize(meta.baseWidth, meta.baseHeight, meta.rotation);
  const text = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    id: uid('a'),
    pageId: meta.id,
    type: 'text',
    x: Math.max(18, display.width - 176),
    y: 52,
    w: Math.min(158, display.width - 36),
    text,
    fontSize: 11,
    font: 'sans',
    color: '#17191d',
  };
}

/** Counts annotations attached to each page id. */
export function countAnnotsByPage(annots: Annot[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const annot of annots) counts[annot.pageId] = (counts[annot.pageId] ?? 0) + 1;
  return counts;
}
