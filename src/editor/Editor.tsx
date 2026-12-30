import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PendingSignature, ShapeStyle } from './PageView';
import type { ToolPanelProps } from './ToolPanel';
import EditorView from './EditorView';
import { INSERT_LABELS, historyReducer } from './EditorCore';
import {
  buildFormOverlays,
  buildPaletteCommands,
  buildSearchMatches,
  readImageFile,
} from './editorHelpers';
import {
  countAnnotsByPage,
  createDateAnnot,
  handleEditorKeyDown,
} from './editorShortcuts';
import { useAsk } from './useAsk';
import { useSettings } from './useSettings';
import type {
  Annot,
  DocState,
  DrawStyle,
  FieldValues,
  FormFieldInfo,
  ImageAnnot,
  InsertMode,
  PageMeta,
  PdfTextSpan,
  TextStyle,
  ToolId,
} from '../types';
import {
  addImagesToPdf,
  buildEditedPdf,
  burnRedactions,
  getFormInfo,
  loadPdf,
  mergePdfBytes,
  protectPdf,
  type RasterUpload,
} from '../lib/pdfEngine';
import { createSamplePdf } from '../lib/sample';
import {
  baseName,
  clamp,
  downloadBytes,
  friendlyError,
  normRotation,
  pageDisplaySize,
  readFileBytes,
  uid,
} from '../lib/geometry';

interface EditorProps {
  initialFiles?: File[];
  loadSample?: boolean;
  onExit: () => void;
}

/* --------------------------------------------------------------- Editor */

export default function Editor({ initialFiles, loadSample, onExit }: EditorProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadMessage, setLoadMessage] = useState('Opening your document…');
  const [loadError, setLoadError] = useState('');

  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    present: { pages: [], annots: [] },
    future: [],
  });
  const presentRef = useRef(history.present);
  presentRef.current = history.present;
  const pages = history.present.pages;
  const annots = history.present.annots;

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('Untitled.pdf');
  const fileNameRef = useRef(fileName);
  fileNameRef.current = fileName;
  const workingBytesRef = useRef<Uint8Array | null>(null);
  const originalRotationsRef = useRef<number[]>([]);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  pdfDocRef.current = pdfDoc;
  const bootedRef = useRef(false);

  const [textsByIndex, setTextsByIndex] = useState<Record<number, string>>({});
  const textsRef = useRef<Record<number, string>>({});
  const [pdfTextByIndex, setPdfTextByIndex] = useState<Record<number, PdfTextSpan[]>>({});
  const pdfTextRef = useRef<Record<number, PdfTextSpan[]>>({});

  const [activeTool, setActiveTool] = useState<ToolId>('edit');
  const [panelOpen, setPanelOpen] = useState(true);
  const [insertMode, setInsertMode] = useState<InsertMode>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [textStyle, setTextStyle] = useState<TextStyle>({ color: '#17191d', font: 'sans', fontSize: 14 });
  const [highlightColor, setHighlightColor] = useState('#ffd45c');
  const [highlightOpacity, setHighlightOpacity] = useState(0.4);
  const [drawStyle, setDrawStyle] = useState<DrawStyle>({ color: '#e75024', width: 2.5, opacity: 1 });
  const [shapeStyle, setShapeStyle] = useState<ShapeStyle>({
    stroke: '#17191d',
    fill: null,
    strokeWidth: 2,
    opacity: 1,
  });
  const [pendingImage, setPendingImage] = useState<PendingSignature | null>(null);
  const [signature, setSignature] = useState<PendingSignature | null>(null);

  const [formInfo, setFormInfo] = useState<FormFieldInfo[]>([]);
  const [fieldValues, setFieldValues] = useState<FieldValues>({});
  const [pdfPassword, setPdfPassword] = useState('');


  const [zoom, setZoom] = useState(1);
  const [currentPosition, setCurrentPosition] = useState(0);
  const initialFitDone = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const pageElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollFrameRef = useRef<number | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [busyDownload, setBusyDownload] = useState(false);
  const [downloadLabel, setDownloadLabel] = useState('Download');
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'info' | 'error' } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const { chatMessages, askBusy, handleAsk, clearChat, handleOcrComplete } = useAsk(presentRef, textsRef);
  const { settings, updateSettings, resetSettings } = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (scrollFrameRef.current) cancelAnimationFrame(scrollFrameRef.current);
    },
    [],
  );

  /* ---------------------------------------------------------- Navigation */

  const maxPageWidth = useMemo(() => {
    if (!pages.length) return 612;
    return Math.max(...pages.map((p) => pageDisplaySize(p.baseWidth, p.baseHeight, p.rotation).width));
  }, [pages]);

  const fitWidth = useCallback(() => {
    const area = canvasAreaRef.current;
    if (!area) return;
    const available = Math.max(220, area.clientWidth - 76);
    setZoom(clamp(available / maxPageWidth, 0.3, 2.2));
  }, [maxPageWidth]);

  const zoomBy = (delta: number) => setZoom((z) => clamp(Math.round((z + delta) * 100) / 100, 0.3, 3));

  const jumpToPosition = useCallback(
    (position: number, smooth = true) => {
      const list = presentRef.current.pages;
      if (!list.length) return;
      const target = clamp(position, 0, list.length - 1);
      setCurrentPosition(target);
      setSelectedId(null);
      setEditingId(null);
      const container = scrollRef.current;
      if (!container) return;
      if (settingsRef.current.pageLayout === 'tabs') {
        container.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      const meta = list[target];
      const el = pageElsRef.current.get(meta.id);
      if (!el) return;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const top = eRect.top - cRect.top + container.scrollTop - 26;
      container.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
    },
    [],
  );

  const registerPage = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) pageElsRef.current.set(id, el);
    else pageElsRef.current.delete(id);
  }, []);

  const handleScroll = useCallback(() => {
    if (scrollFrameRef.current) return;
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const container = scrollRef.current;
      if (!container) return;
      const list = presentRef.current.pages;
      if (!list.length) return;
      const cRect = container.getBoundingClientRect();
      const marker = cRect.top + cRect.height * 0.34;
      let active = 0;
      list.forEach((meta, index) => {
        const el = pageElsRef.current.get(meta.id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top <= marker) active = index;
      });
      setCurrentPosition((prev) => (prev === active ? prev : active));
    });
  }, []);

  /* --------------------------------------------------------------- Boot */

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;

    (async () => {
      try {
        setStatus('loading');
        setLoadMessage('Opening your document…');
        let bytes: Uint8Array | null = null;
        let name = 'Untitled.pdf';
        const warnings: string[] = [];

        if (loadSample) {
          setLoadMessage('Setting the table…');
          bytes = await createSamplePdf();
          name = 'Lume Sample - Field Guide.pdf';
        } else if (initialFiles?.length) {
          const first = initialFiles[0];
          name = first.name;
          bytes = await readFileBytes(first);
          for (const extra of initialFiles.slice(1)) {
            try {
              const add = await readFileBytes(extra);
              bytes = await mergePdfBytes(bytes, [add]);
            } catch {
              warnings.push(extra.name);
            }
          }
        }
        if (!bytes) throw new Error('No PDF file was provided.');

        setLoadMessage('Reading pages and text…');
        const loaded = await loadPdf(bytes);
        workingBytesRef.current = bytes;
        originalRotationsRef.current = loaded.pages.map((p) => p.rotation);
        textsRef.current = loaded.texts;
        setTextsByIndex(loaded.texts);
        pdfTextRef.current = loaded.textSpans;
        setPdfTextByIndex(loaded.textSpans);
        pdfDocRef.current = loaded.pdf;
        setPdfDoc(loaded.pdf);
        setFileName(name);
        dispatch({ type: 'reset', doc: { pages: loaded.pages, annots: [] } });
        try {
          setFormInfo(await getFormInfo(bytes));
        } catch {
          setFormInfo([]);
        }
        setStatus('ready');
        window.setTimeout(() => {
          if (!initialFitDone.current) {
            initialFitDone.current = true;
            fitWidth();
          }
        }, 90);
        if (warnings.length) {
          window.setTimeout(
            () => showToast(`Could not merge: ${warnings.join(', ')}. Other files are open.`, 'error'),
            120,
          );
        }
      } catch (error) {
        console.error(error);
        setLoadError(friendlyError(error));
        setStatus('error');
      }
    })();
  }, [fitWidth, initialFiles, loadSample, showToast]);

  // Reset to page one when the document is first ready.
  useEffect(() => {
    if (status === 'ready') setCurrentPosition(0);
  }, [status]);

  useEffect(() => {
    if (currentPosition > pages.length - 1 && pages.length) {
      setCurrentPosition(Math.max(0, pages.length - 1));
    }
  }, [pages.length, currentPosition]);

  /* --------------------------------------------------------- Annot logic */

  const addAnnot = useCallback((annot: Annot) => dispatch({ type: 'add', annot }), []);
  const updateAnnot = useCallback((id: string, patch: Partial<Annot>, withHistory = false) => {
    dispatch({ type: 'update', id, patch, history: withHistory });
  }, []);
  const checkpoint = useCallback((before: DocState) => dispatch({ type: 'checkpoint', before }), []);
  const getDocState = useCallback(() => presentRef.current, []);

  const deleteAnnot = useCallback(
    (id: string) => {
      dispatch({ type: 'delete', id });
      setSelectedId((current) => (current === id ? null : current));
      setEditingId((current) => (current === id ? null : current));
    },
    [],
  );

  // Inline text edits are recorded as one undo step (not one per keystroke).
  const editBaselineRef = useRef<DocState | null>(null);
  const editAnnotIdRef = useRef<string | null>(null);
  const handleEdit = useCallback((id: string | null, baseline?: DocState) => {
    if (id) {
      editAnnotIdRef.current = id;
      editBaselineRef.current = baseline ?? presentRef.current;
      setEditingId(id);
      return;
    }
    const editingAnnotId = editAnnotIdRef.current;
    const before = editBaselineRef.current;
    editAnnotIdRef.current = null;
    editBaselineRef.current = null;
    setEditingId(null);
    if (!editingAnnotId || !before) return;
    const current = presentRef.current;
    const annot = current.annots.find((a) => a.id === editingAnnotId);
    if (!annot || (annot.type !== 'text' && annot.type !== 'note' && annot.type !== 'pdftext')) return;
    const previous = before.annots.find((a) => a.id === editingAnnotId);
    if (!previous) {
      if (annot.type === 'pdftext') {
        // An existing text line: no change means no edit at all. Emptying it deletes the line.
        if (annot.text === annot.original) {
          dispatch({ type: 'removeSilent', id: editingAnnotId });
          setSelectedId((currentId) => (currentId === editingAnnotId ? null : currentId));
        } else if (before !== current) {
          dispatch({ type: 'checkpoint', before });
        }
        return;
      }
      // New text box or note: drop it if left untouched; otherwise undo removes it whole.
      if (!annot.text.trim() || annot.text === 'Type your text' || annot.text === 'New note') {
        dispatch({ type: 'removeSilent', id: editingAnnotId });
        setSelectedId((currentId) => (currentId === editingAnnotId ? null : currentId));
      } else if (before !== current) {
        dispatch({ type: 'checkpoint', before });
      }
      return;
    }
    if (
      (previous.type === 'text' || previous.type === 'note' || previous.type === 'pdftext') &&
      (previous.text !== annot.text || (previous.type === 'pdftext' && previous.w !== annot.w))
    ) {
      dispatch({ type: 'checkpoint', before });
    }
  }, []);

  const duplicateAnnot = useCallback((id: string) => {
    const state = presentRef.current;
    const source = state.annots.find((a) => a.id === id);
    if (!source) return;
    const meta = state.pages.find((p) => p.id === source.pageId);
    if (!meta) return;
    const newId = uid('a');
    let copy: Annot;

    if (source.type === 'line') {
      const maxX = Math.max(source.x1, source.x2);
      const maxY = Math.max(source.y1, source.y2);
      const dx = maxX + 16 <= meta.baseWidth ? 14 : -14;
      const dy = maxY + 16 <= meta.baseHeight ? 14 : -14;
      copy = { ...source, id: newId, x1: source.x1 + dx, y1: source.y1 + dy, x2: source.x2 + dx, y2: source.y2 + dy };
    } else if (source.type === 'draw') {
      const maxX = Math.max(...source.points.map((p) => p[0]));
      const maxY = Math.max(...source.points.map((p) => p[1]));
      const dx = maxX + 16 <= meta.baseWidth ? 12 : -12;
      const dy = maxY + 16 <= meta.baseHeight ? 12 : -12;
      copy = { ...source, id: newId, points: source.points.map(([x, y]) => [x + dx, y + dy] as [number, number]) };
    } else {
      const dx = source.x + source.w + 16 <= meta.baseWidth ? 14 : -14;
      const dy = source.y + (source.type === 'text' ? 12 : source.h) + 16 <= meta.baseHeight ? 14 : -14;
      copy = { ...source, id: newId, x: source.x + dx, y: source.y + dy };
    }
    dispatch({ type: 'add', annot: copy });
    setSelectedId(newId);
    setEditingId(null);
  }, []);

  const undo = useCallback(() => {
    dispatch({ type: 'undo' });
    setSelectedId(null);
    setEditingId(null);
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'redo' });
    setSelectedId(null);
    setEditingId(null);
  }, []);

  /* ---------------------------------------------------------- Page logic */

  const commitDoc = useCallback((doc: DocState) => dispatch({ type: 'commit', doc }), []);

  const rotatePage = useCallback(
    (id: string, delta: number) => {
      const current = presentRef.current;
      commitDoc({
        ...current,
        pages: current.pages.map((p) =>
          p.id === id ? { ...p, rotation: normRotation(p.rotation + delta) } : p,
        ),
      });
    },
    [commitDoc],
  );

  const deletePage = useCallback(
    (id: string) => {
      const current = presentRef.current;
      if (current.pages.length <= 1) {
        showToast('Keep at least one page in the document.', 'error');
        return;
      }
      commitDoc({
        pages: current.pages.filter((p) => p.id !== id),
        annots: current.annots.filter((a) => a.pageId !== id),
      });
      setSelectedId(null);
      setEditingId(null);
      showToast('Page removed. Undo brings it back.');
    },
    [commitDoc, showToast],
  );

  const duplicatePage = useCallback(
    (id: string) => {
      const current = presentRef.current;
      const index = current.pages.findIndex((p) => p.id === id);
      if (index < 0) return;
      const meta = current.pages[index];
      const newId = uid('page');
      const newMeta: PageMeta = { ...meta, id: newId };
      const copied = current.annots
        .filter((a) => a.pageId === id)
        .map((a) => ({ ...a, id: uid('a'), pageId: newId }) as Annot);
      const nextPages = [...current.pages];
      nextPages.splice(index + 1, 0, newMeta);
      commitDoc({ pages: nextPages, annots: [...current.annots, ...copied] });
    },
    [commitDoc],
  );

  const movePage = useCallback(
    (id: string, direction: -1 | 1) => {
      const current = presentRef.current;
      const index = current.pages.findIndex((p) => p.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.pages.length) return;
      const nextPages = [...current.pages];
      [nextPages[index], nextPages[target]] = [nextPages[target], nextPages[index]];
      commitDoc({ ...current, pages: nextPages });
    },
    [commitDoc],
  );

  const reorderPage = useCallback(
    (fromId: string, toId: string) => {
      const current = presentRef.current;
      const fromIndex = current.pages.findIndex((p) => p.id === fromId);
      const toIndex = current.pages.findIndex((p) => p.id === toId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
      const nextPages = [...current.pages];
      const [moved] = nextPages.splice(fromIndex, 1);
      nextPages.splice(toIndex, 0, moved);
      commitDoc({ ...current, pages: nextPages });
    },
    [commitDoc],
  );

  const clearRedactions = useCallback(() => {
    const current = presentRef.current;
    commitDoc({ ...current, annots: current.annots.filter((a) => a.type !== 'redact') });
    setInsertMode('select');
    setSelectedId(null);
    setEditingId(null);
    showToast('Redaction boxes cleared.');
  }, [commitDoc, showToast]);

  /* --------------------------------------------------- Merging / imports */

  const appendLoadedPdf = useCallback(
    async (merged: Uint8Array, beforeCount: number, message: string) => {
      const loaded = await loadPdf(merged);
      workingBytesRef.current = merged;
      const combinedTexts = { ...textsRef.current, ...loaded.texts };
      textsRef.current = combinedTexts;
      setTextsByIndex(combinedTexts);
      const combinedSpans = { ...pdfTextRef.current, ...loaded.textSpans };
      pdfTextRef.current = combinedSpans;
      setPdfTextByIndex(combinedSpans);
      pdfDocRef.current = loaded.pdf;
      setPdfDoc(loaded.pdf);
      const newMetas = loaded.pages.slice(beforeCount).map((meta) => ({ ...meta, id: uid('page') }));
      if (!newMetas.length) {
        showToast('No new pages were found in those files.', 'error');
        return;
      }
      originalRotationsRef.current = [...originalRotationsRef.current, ...newMetas.map((m) => m.rotation)];
      const current = presentRef.current;
      commitDoc({ pages: [...current.pages, ...newMetas], annots: current.annots });
      try {
        setFormInfo(await getFormInfo(merged));
      } catch {
        // Keep the previous form info if it cannot be re-read.
      }
      showToast(message);
    },
    [commitDoc, showToast],
  );

  const handleAddPdfs = useCallback(
    async (files: File[]) => {
      if (!files.length || !workingBytesRef.current) return;
      setBusy(true);
      try {
        const beforeCount = pdfDocRef.current?.numPages ?? 0;
        let merged = workingBytesRef.current;
        const rejected: string[] = [];
        let added = 0;
        for (const file of files) {
          try {
            const bytes = await readFileBytes(file);
            merged = await mergePdfBytes(merged, [bytes]);
            added += 1;
          } catch {
            rejected.push(file.name);
          }
        }
        if (!added) {
          showToast('Could not merge those PDFs. They may be password-protected.', 'error');
          return;
        }
        await appendLoadedPdf(
          merged,
          beforeCount,
          `Merged ${added} PDF${added === 1 ? '' : 's'}${rejected.length ? ` · skipped ${rejected.length}` : ''}.`,
        );
      } catch (error) {
        showToast(friendlyError(error), 'error');
      } finally {
        setBusy(false);
      }
    },
    [appendLoadedPdf, showToast],
  );

  const handleAddImages = useCallback(
    async (files: File[]) => {
      if (!files.length || !workingBytesRef.current) return;
      setBusy(true);
      try {
        const beforeCount = pdfDocRef.current?.numPages ?? 0;
        const uploads: RasterUpload[] = [];
        for (const file of files) {
          if (!/^image\/(png|jpeg)$/i.test(file.type)) continue;
          uploads.push({ bytes: await readFileBytes(file), type: file.type });
        }
        if (!uploads.length) {
          showToast('Choose PNG or JPG images.', 'error');
          return;
        }
        const merged = await addImagesToPdf(workingBytesRef.current, uploads);
        await appendLoadedPdf(
          merged,
          beforeCount,
          `Added ${uploads.length} image page${uploads.length === 1 ? '' : 's'}.`,
        );
      } catch (error) {
        showToast(friendlyError(error), 'error');
      } finally {
        setBusy(false);
      }
    },
    [appendLoadedPdf, showToast],
  );

  /* --------------------------------------------------- Build & download */

  const structureUnchanged = useMemo(() => {
    if (!pdfDoc) return false;
    const rots = originalRotationsRef.current;
    return (
      pages.length === pdfDoc.numPages &&
      pages.every((p, i) => p.index === i && p.rotation === rots[i])
    );
  }, [pdfDoc, pages]);

  const buildSafePdf = useCallback(
    async (stateOverride?: DocState): Promise<{ bytes: Uint8Array; preserved: boolean }> => {
      const working = workingBytesRef.current;
      if (!working) throw new Error('The document is not ready yet.');
      const docState = stateOverride ?? presentRef.current;
      const preserved = stateOverride ? true : structureUnchanged;
      const built = await buildEditedPdf({
        bytes: working,
        state: docState,
        fieldValues: preserved ? fieldValues : undefined,
        formInfo: preserved ? formInfo : undefined,
      });
      const safe = await burnRedactions(built.bytes, docState);
      return { bytes: safe, preserved: built.structurePreserved && preserved };
    },
    [fieldValues, formInfo, structureUnchanged],
  );

  const getSafeBytes = useCallback(async () => (await buildSafePdf()).bytes, [buildSafePdf]);

  const handleDownload = useCallback(async () => {
    if (busyDownload) return;
    setBusyDownload(true);
    setDownloadLabel('Building…');
    try {
      const { bytes: safe, preserved } = await buildSafePdf();
      let out = safe;
      if (pdfPassword) {
        setDownloadLabel('Encrypting…');
        out = await protectPdf(safe, pdfPassword);
      }
      downloadBytes(out, `${baseName(fileNameRef.current)}-edited.pdf`);
      const notes: string[] = [];
      const hasRedactions = presentRef.current.annots.some((a) => a.type === 'redact');
      if (hasRedactions) notes.push('Redactions were burned in permanently.');
      if (pdfPassword) notes.push('Protected with AES-256.');
      if (!preserved && Object.keys(fieldValues).length) {
        notes.push('Form values were skipped because page order or rotation changed.');
      }
      showToast(notes.length ? `Downloaded. ${notes.join(' ')}` : 'Downloaded your edited PDF.');
    } catch (error) {
      console.error(error);
      showToast(friendlyError(error), 'error');
    } finally {
      setBusyDownload(false);
      setDownloadLabel('Download');
    }
  }, [buildSafePdf, busyDownload, fieldValues, pdfPassword, showToast]);

  const handleExtractPages = useCallback(
    async (positions: number[]) => {
      const current = presentRef.current;
      const wanted = new Set(positions.map((pos) => current.pages[pos]?.id).filter(Boolean));
      const selectedPages = current.pages.filter((p) => wanted.has(p.id));
      if (!selectedPages.length) return;
      try {
        const temp: DocState = {
          pages: selectedPages,
          annots: current.annots.filter((a) => wanted.has(a.pageId)),
        };
        const { bytes } = await buildSafePdf(temp);
        const label = positions.length === selectedPages.length && positions.length === current.pages.length ? 'copy' : 'extract';
        downloadBytes(bytes, `${baseName(fileNameRef.current)}-${label}.pdf`);
        showToast(`Downloaded ${selectedPages.length} extracted ${selectedPages.length === 1 ? 'page' : 'pages'}.`);
      } catch (error) {
        showToast(friendlyError(error), 'error');
      }
    },
    [buildSafePdf, showToast],
  );

  /* -------------------------------------------------------------- Tools */

  const selectTool = useCallback((tool: ToolId) => {
    setActiveTool((current) => {
      if (current === tool) {
        setPanelOpen((open) => !open);
        return current;
      }
      setPanelOpen(true);
      setInsertMode('select');
      setSelectedId(null);
      setEditingId(null);
      return tool;
    });
  }, []);

  const openAsk = useCallback(() => {
    setActiveTool('ask');
    setPanelOpen(true);
    setInsertMode('select');
    setEditingId(null);
  }, []);

  const setMode = useCallback(
    (mode: InsertMode) => {
      if (mode === 'signature' && !signature) {
        setActiveTool('sign');
        setPanelOpen(true);
        showToast('Create or choose a signature first.');
        return;
      }
      if (mode === 'image' && !pendingImage) {
        setActiveTool('edit');
        setPanelOpen(true);
        return;
      }
      setInsertMode(mode);
      if (mode !== 'select') {
        setSelectedId(null);
        setEditingId(null);
      }
    },
    [pendingImage, signature, showToast],
  );

  const handlePlaced = useCallback(() => {
    setInsertMode('select');
  }, []);

  const handlePickImage = useCallback(
    async (file: File) => {
      if (!/^image\/(png|jpeg)$/i.test(file.type)) {
        showToast('Choose a PNG or JPG image.', 'error');
        return;
      }
      try {
        const dims = await readImageFile(file);
        const fit = Math.min(1, 250 / dims.width, 320 / dims.height);
        setPendingImage({ ...dims, width: dims.width * fit, height: dims.height * fit });
        setInsertMode('image');
        setSelectedId(null);
        setEditingId(null);
        showToast('Image ready. Click the page to place it.');
      } catch (error) {
        showToast(friendlyError(error), 'error');
      }
    },
    [showToast],
  );

  const handleReplaceImage = useCallback(
    async (file: File) => {
      const current = presentRef.current;
      const target = current.annots.find((a) => a.id === selectedId && a.type === 'image');
      if (!target || target.type !== 'image') return;
      if (!/^image\/(png|jpeg)$/i.test(file.type)) {
        showToast('Choose a PNG or JPG image.', 'error');
        return;
      }
      try {
        const img = await readImageFile(file);
        const meta = current.pages.find((p) => p.id === target.pageId);
        const pageW = meta?.baseWidth ?? target.x + target.w + 20;
        const pageH = meta?.baseHeight ?? target.y + target.h + 20;
        let w = Math.min(target.w, Math.max(24, pageW - target.x - 6));
        let h = w * (img.height / img.width);
        const maxH = Math.max(24, pageH - target.y - 6);
        if (h > maxH) {
          h = maxH;
          w = h * (img.width / img.height);
        }
        updateAnnot(
          target.id,
          { dataUrl: img.dataUrl, w, h, rotation: 0, flipH: false, flipV: false } as Partial<Annot>,
          true,
        );
        showToast('Image replaced. Drag the corners to resize it.');
      } catch (error) {
        showToast(friendlyError(error), 'error');
      }
    },
    [selectedId, showToast, updateAnnot],
  );

  const updateSelectedImage = useCallback(
    (patch: Partial<ImageAnnot>, history = false) => {
      if (!selectedId) return;
      const target = presentRef.current.annots.find((a) => a.id === selectedId);
      if (!target || target.type !== 'image') return;
      updateAnnot(selectedId, patch as Partial<Annot>, history);
    },
    [selectedId, updateAnnot],
  );

  const switchTool = useCallback((tool: ToolId) => {
    setActiveTool(tool);
    setPanelOpen(true);
    setInsertMode('select');
    setSelectedId(null);
    setEditingId(null);
  }, []);

  const handleSetSignature = useCallback(
    (sig: PendingSignature | null) => {
      setSignature(sig);
      if (!sig && insertMode === 'signature') setInsertMode('select');
    },
    [insertMode],
  );

  const addDate = useCallback(() => {
    const annot = createDateAnnot(presentRef.current.pages, currentPosition);
    if (!annot) return;
    dispatch({ type: 'add', annot });
    setSelectedId(annot.id);
    setInsertMode('select');
    setEditingId(null);
    showToast('Today’s date added near the top of the page. Drag to move it.');
  }, [currentPosition, showToast]);

  /* ------------------------------------------------------------ Search */

  const searchMatches = useMemo(
    () => buildSearchMatches(pages, searchQuery, textsByIndex),
    [pages, searchQuery, textsByIndex],
  );

  const toggleSearch = useCallback(() => {
    setSearchOpen((open) => {
      const next = !open;
      if (!next) setSearchQuery('');
      return next;
    });
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [searchOpen]);

  /* ----------------------------------------------------------- Palette */

  const commands = useMemo(
    () =>
      buildPaletteCommands({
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
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paletteQuery, currentPosition, handleDownload, undo, redo, fitWidth, addDate, jumpToPosition],
  );

  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    setPaletteQuery('');
    setPaletteIndex(0);
  }, []);

  const openPalette = useCallback(() => {
    setPaletteOpen(true);
    setPaletteQuery('');
    setPaletteIndex(0);
    window.setTimeout(() => paletteInputRef.current?.focus(), 30);
  }, []);

  const runCommand = useCallback(
    (index: number) => {
      const command = commands[index];
      if (!command) return;
      closePalette();
      command.run();
    },
    [commands, closePalette],
  );

  /* --------------------------------------------------------- Shortcuts */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) =>
      handleEditorKeyDown(event, {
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
        getAnnot: (id) => presentRef.current.annots.find((a) => a.id === id),
      });
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    closePalette,
    currentPosition,
    deleteAnnot,
    editingId,
    handleDownload,
    insertMode,
    jumpToPosition,
    openPalette,
    paletteOpen,
    redo,
    searchOpen,
    selectedId,
    undo,
    updateAnnot,
  ]);

  /* ---------------------------------------------------------- Render data */

  const annotCounts = useMemo(() => countAnnotsByPage(annots), [annots]);

  const formOverlaysFor = useCallback(
    (meta: PageMeta) => buildFormOverlays(formInfo, fieldValues, meta, activeTool === 'forms'),
    [activeTool, fieldValues, formInfo],
  );

  const redactionCount = useMemo(() => annots.filter((a) => a.type === 'redact').length, [annots]);
  const selectedAnnot = useMemo(() => annots.find((a) => a.id === selectedId) ?? null, [annots, selectedId]);

  const panelProps: ToolPanelProps = {
    selectedAnnot,
    onSwitchTool: switchTool,
    onReplaceImage: (file) => void handleReplaceImage(file),
    onUpdateSelectedImage: updateSelectedImage,
    activeTool,
    onClose: () => setPanelOpen(false),
    insertMode,
    onSetInsertMode: setMode,
    textStyle,
    onTextStyle: setTextStyle,
    highlightColor,
    onHighlightColor: setHighlightColor,
    highlightOpacity,
    onHighlightOpacity: setHighlightOpacity,
    drawStyle,
    onDrawStyle: setDrawStyle,
    shapeStyle,
    onShapeStyle: setShapeStyle,
    pendingImage,
    onPickImage: (file) => void handlePickImage(file),
    onClearPendingImage: () => setPendingImage(null),
    signature,
    onSetSignature: handleSetSignature,
    onAddDate: addDate,
    pdfDoc,
    pages,
    annotCounts,
    currentPosition,
    onJumpToPosition: (position) => jumpToPosition(position),
    onRotatePage: rotatePage,
    onDeletePage: deletePage,
    onDuplicatePage: duplicatePage,
    onMovePage: movePage,
    onReorderPage: reorderPage,
    onAddPdfs: handleAddPdfs,
    onAddImages: handleAddImages,
    onExtractPages: handleExtractPages,
    busy,
    getSafeBytes,
    fileNameBase: baseName(fileName),
    pdfPassword,
    onApplyPassword: setPdfPassword,
    redactionCount,
    onClearRedactions: clearRedactions,
    formInfo,
    fieldValues,
    onFieldChange: (name, value) => setFieldValues((prev) => ({ ...prev, [name]: value })),
    structureUnchanged,
    chatMessages,
    askBusy,
    onAsk: (question) => void handleAsk(question),
    onClearChat: clearChat,
    onOcrComplete: handleOcrComplete,
    onToast: showToast,
    settings,
    onUpdateSettings: updateSettings,
    onResetSettings: resetSettings,
  };

  const zoomPercent = Math.round(zoom * 100);
  const displayLabel = insertMode !== 'select' ? `${INSERT_LABELS[insertMode]} tool` : panelOpen ? null : 'Tools hidden';

  const viewProps = {
    status,
    loadMessage,
    loadError,
    onExit,
    history,
    undo,
    redo,
    fileName,
    pages,
    annots,
    pdfDoc,
    selectedId,
    editingId,
    setSelectedId,
    setEditingId,
    insertMode,
    setInsertMode,
    textStyle,
    highlightColor,
    highlightOpacity,
    drawStyle,
    shapeStyle,
    pendingImage,
    signature,
    settings,
    pdfTextFor: (meta: PageMeta) => pdfTextByIndex[meta.index] ?? [],
    textEditable: activeTool === 'edit' && (insertMode === 'select' || insertMode === 'pdftext'),
    formOverlaysFor,
    getDocState,
    handleEdit,
    addAnnot,
    updateAnnot,
    checkpoint,
    deleteAnnot,
    duplicateAnnot,
    handlePlaced,
    registerPage,
    zoom,
    zoomPercent,
    fitWidth,
    zoomBy,
    currentPosition,
    jumpToPosition,
    panelOpen,
    setPanelOpen,
    activeTool,
    selectTool,
    openAsk,
    toggleSearch,
    searchOpen,
    setSearchOpen,
    searchInputRef,
    searchQuery,
    setSearchQuery,
    searchMatches,
    handleDownload,
    busyDownload,
    downloadLabel,
    pdfPassword,
    panelProps,
    displayLabel,
    scrollRef,
    canvasAreaRef,
    handleScroll,
    toast,
    setToast,
    paletteOpen,
    closePalette,
    paletteInputRef,
    paletteQuery,
    setPaletteQuery,
    paletteIndex,
    setPaletteIndex,
    commands,
    runCommand,
  };

  return <EditorView {...viewProps} />;
}
