import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type {
  Annot,
  DocState,
  DrawStyle,
  FontKey,
  FormFieldInfo,
  InsertMode,
  PageMeta,
  TextStyle,
} from '../types';
import {
  clamp,
  displayToCanonical,
  hexToRgba,
  pageDisplaySize,
  planeTransform,
  uid,
} from '../lib/geometry';

export interface ShapeStyle {
  stroke: string;
  fill: string | null;
  strokeWidth: number;
  opacity: number;
}

export interface PendingSignature {
  dataUrl: string;
  width: number;
  height: number;
}

export interface FormOverlayItem {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: FormFieldInfo['kind'];
  text: string;
  checked: boolean;
  active: boolean;
}

interface PageViewProps {
  pdfDoc: PDFDocumentProxy;
  meta: PageMeta;
  position: number;
  zoom: number;
  annots: Annot[];
  selectedId: string | null;
  editingId: string | null;
  insertMode: InsertMode;
  textStyle: TextStyle;
  highlightColor: string;
  highlightOpacity: number;
  drawStyle: DrawStyle;
  shapeStyle: ShapeStyle;
  pendingImage: PendingSignature | null;
  pendingSignature: PendingSignature | null;
  formOverlays: FormOverlayItem[];
  getDocState: () => DocState;
  onSelect: (id: string | null) => void;
  onEdit: (id: string | null, baseline?: DocState) => void;
  onAdd: (annot: Annot) => void;
  onUpdate: (id: string, patch: Partial<Annot>, history?: boolean) => void;
  onCheckpoint: (before: DocState) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onPlaced: () => void;
  registerPage: (id: string, el: HTMLDivElement | null) => void;
}

const FONT_CSS: Record<FontKey, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  hand: 'var(--font-hand)',
};

type MoveOrigin =
  | { x: number; y: number }
  | { x1: number; y1: number; x2: number; y2: number };

type DragState =
  | { kind: 'move'; id: string; start: [number, number]; before: DocState; moved: boolean; origin: MoveOrigin }
  | { kind: 'shape'; id: string; mode: InsertMode; start: [number, number] }
  | { kind: 'draw'; id: string };

function EditingTextArea({
  value,
  onChange,
  onBlur,
  style,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  style: CSSProperties;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (value === 'Type your text' || value === 'New note') el.select();
    // Only on mount: do not steal the selection while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <textarea
      ref={ref}
      className={`annot-editing ${className}`}
      style={style}
      value={value}
      spellCheck
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    />
  );
}

export default function PageView({
  pdfDoc,
  meta,
  position,
  zoom,
  annots,
  selectedId,
  editingId,
  insertMode,
  textStyle,
  highlightColor,
  highlightOpacity,
  drawStyle,
  shapeStyle,
  pendingImage,
  pendingSignature,
  formOverlays,
  getDocState,
  onSelect,
  onEdit,
  onAdd,
  onUpdate,
  onCheckpoint,
  onDelete,
  onDuplicate,
  onPlaced,
  registerPage,
}: PageViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageElRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [visible, setVisible] = useState(position < 4);
  const [rendering, setRendering] = useState(true);

  const { baseWidth: W, baseHeight: H, rotation } = meta;
  const display = pageDisplaySize(W, H, rotation);
  const pageW = display.width * zoom;
  const pageH = display.height * zoom;

  // Reveal pages just before they scroll into view.
  useEffect(() => {
    if (visible) return;
    const el = pageElRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '1000px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  // Render the page with pdf.js whenever zoom, rotation, or the source changes.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;

    const render = async () => {
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(meta.index + 1);
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom * dpr, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        task = page.render({ canvas, viewport });
        await task.promise;
        if (!cancelled) setRendering(false);
      } catch (error) {
        const name = (error as { name?: string } | null)?.name;
        if (name !== 'RenderingCancelledException' && !cancelled) {
          console.warn('Page render failed', error);
          setRendering(false);
        }
      }
    };
    void render();

    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // The render task may already be finished.
      }
    };
  }, [pdfDoc, meta.index, rotation, zoom, visible]);

  const planeStyle = useMemo<CSSProperties>(
    () => ({
      width: W * zoom,
      height: H * zoom,
      transform: planeTransform(rotation, W, H, zoom),
      transformOrigin: '0 0',
    }),
    [rotation, W, H, zoom],
  );

  const toCanonical = (event: { clientX: number; clientY: number }): [number, number] => {
    const el = pageElRef.current;
    if (!el) return [0, 0];
    const rect = el.getBoundingClientRect();
    const dx = (event.clientX - rect.left) / zoom;
    const dy = (event.clientY - rect.top) / zoom;
    const [u, v] = displayToCanonical(dx, dy, rotation, W, H);
    return [clamp(u, 0, W), clamp(v, 0, H)];
  };

  const clampToPage = (annot: Annot): Annot => {
    if (annot.type === 'line') {
      const minX = Math.min(annot.x1, annot.x2);
      const maxX = Math.max(annot.x1, annot.x2);
      const minY = Math.min(annot.y1, annot.y2);
      const maxY = Math.max(annot.y1, annot.y2);
      const dx = minX < 0 ? -minX : maxX > W ? W - maxX : 0;
      const dy = minY < 0 ? -minY : maxY > H ? H - maxY : 0;
      return { ...annot, x1: annot.x1 + dx, x2: annot.x2 + dx, y1: annot.y1 + dy, y2: annot.y2 + dy };
    }
    if (annot.type === 'draw') {
      return {
        ...annot,
        points: annot.points.map(([x, y]) => [clamp(x, 0, W), clamp(y, 0, H)] as [number, number]),
      };
    }
    const width = annot.w;
    const height = annot.type === 'text' ? 0 : annot.h;
    return {
      ...annot,
      x: clamp(annot.x, 0, Math.max(0, W - width)),
      y: clamp(annot.y, 0, Math.max(0, H - height)),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // Stop the browser's default mouse-down focus shift. Otherwise it can blur a
    // text box the instant it appears under the pointer.
    if (insertMode !== 'select') event.preventDefault();
    const target = event.target as Element;
    const annotEl = target.closest('[data-annot-id]');
    const [u, v] = toCanonical(event);

    if (insertMode === 'select') {
      if (!annotEl) {
        onSelect(null);
        if (editingId) onEdit(null);
        return;
      }
      const id = annotEl.getAttribute('data-annot-id');
      if (!id) return;
      if (editingId === id) return; // Let the textarea handle its own pointer events.
      const annot = annots.find((a) => a.id === id);
      if (!annot) return;
      if (editingId) onEdit(null);
      onSelect(id);

      if (annot.type === 'draw') return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        kind: 'move',
        id,
        start: [u, v],
        before: getDocState(),
        moved: false,
        origin:
          annot.type === 'line'
            ? { x1: annot.x1, y1: annot.y1, x2: annot.x2, y2: annot.y2 }
            : { x: annot.x, y: annot.y },
      };
      return;
    }

    // Creation modes always start a fresh element, even over an existing one.
    const id = uid('a');
    const pageId = meta.id;

    if (insertMode === 'text') {
      const before = getDocState();
      const annot: Annot = {
        id,
        pageId,
        type: 'text',
        x: clamp(u, 0, Math.max(0, W - 220)),
        y: clamp(v, 0, Math.max(0, H - 30)),
        w: Math.min(240, Math.max(120, W - 24)),
        text: 'Type your text',
        fontSize: textStyle.fontSize,
        font: textStyle.font,
        color: textStyle.color,
      };
      onAdd(annot);
      onSelect(id);
      onEdit(id, before);
      onPlaced();
      return;
    }

    if (insertMode === 'note') {
      const before = getDocState();
      const w = Math.min(176, Math.max(120, W - 24));
      const annot: Annot = {
        id,
        pageId,
        type: 'note',
        x: clamp(u, 0, Math.max(0, W - w)),
        y: clamp(v, 0, Math.max(0, H - 82)),
        w,
        h: 78,
        text: 'New note',
        color: '#f4b740',
      };
      onAdd(annot);
      onSelect(id);
      onEdit(id, before);
      onPlaced();
      return;
    }

    if (insertMode === 'image' || insertMode === 'signature') {
      const pending = insertMode === 'image' ? pendingImage : pendingSignature;
      if (!pending) return;
      const ratio = pending.height / pending.width;
      let targetW = Math.max(24, Math.min(pending.width, W - 32));
      let targetH = targetW * ratio;
      if (targetH > H * 0.6) {
        targetH = H * 0.6;
        targetW = targetH / ratio;
      }
      const annot: Annot = {
        id,
        pageId,
        type: 'image',
        kind: insertMode,
        x: clamp(u - targetW / 2, 0, Math.max(0, W - targetW)),
        y: clamp(v - targetH / 2, 0, Math.max(0, H - targetH)),
        w: targetW,
        h: targetH,
        dataUrl: pending.dataUrl,
        opacity: 1,
      };
      onAdd(annot);
      onSelect(id);
      onPlaced();
      return;
    }

    if (insertMode === 'highlight') {
      const annot: Annot = {
        id,
        pageId,
        type: 'highlight',
        x: u,
        y: v,
        w: 1,
        h: 1,
        color: highlightColor,
        opacity: highlightOpacity,
      };
      onAdd(annot);
      onSelect(id);
      dragRef.current = { kind: 'shape', id, mode: 'highlight', start: [u, v] };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (insertMode === 'redact') {
      const annot: Annot = { id, pageId, type: 'redact', x: u, y: v, w: 1, h: 1 };
      onAdd(annot);
      onSelect(id);
      dragRef.current = { kind: 'shape', id, mode: 'redact', start: [u, v] };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (insertMode === 'rect' || insertMode === 'ellipse') {
      const annot: Annot = {
        id,
        pageId,
        type: 'shape',
        shape: insertMode,
        x: u,
        y: v,
        w: 1,
        h: 1,
        stroke: shapeStyle.stroke,
        strokeWidth: shapeStyle.strokeWidth,
        fill: shapeStyle.fill,
        opacity: shapeStyle.opacity,
      };
      onAdd(annot);
      onSelect(id);
      dragRef.current = { kind: 'shape', id, mode: insertMode, start: [u, v] };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (insertMode === 'line' || insertMode === 'arrow') {
      const annot: Annot = {
        id,
        pageId,
        type: 'line',
        shape: insertMode,
        x1: u,
        y1: v,
        x2: u,
        y2: v,
        stroke: shapeStyle.stroke,
        strokeWidth: shapeStyle.strokeWidth,
        opacity: shapeStyle.opacity,
      };
      onAdd(annot);
      onSelect(id);
      dragRef.current = { kind: 'shape', id, mode: insertMode, start: [u, v] };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (insertMode === 'draw') {
      const annot: Annot = {
        id,
        pageId,
        type: 'draw',
        points: [[u, v]],
        color: drawStyle.color,
        width: drawStyle.width,
        opacity: drawStyle.opacity,
      };
      onAdd(annot);
      onSelect(id);
      dragRef.current = { kind: 'draw', id };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const [u, v] = toCanonical(event);

    if (drag.kind === 'move') {
      const annot = annots.find((a) => a.id === drag.id);
      if (!annot) return;
      const dx = u - drag.start[0];
      const dy = v - drag.start[1];
      if (!drag.moved && Math.hypot(dx, dy) < 0.6) return;
      drag.moved = true;

      if (annot.type === 'line') {
        const origin = drag.origin as { x1: number; y1: number; x2: number; y2: number };
        const minX = Math.min(origin.x1, origin.x2);
        const maxX = Math.max(origin.x1, origin.x2);
        const minY = Math.min(origin.y1, origin.y2);
        const maxY = Math.max(origin.y1, origin.y2);
        const cdx = clamp(dx, -minX, W - maxX);
        const cdy = clamp(dy, -minY, H - maxY);
        onUpdate(drag.id, {
          x1: origin.x1 + cdx,
          y1: origin.y1 + cdy,
          x2: origin.x2 + cdx,
          y2: origin.y2 + cdy,
        } as Partial<Annot>);
        return;
      }
      if (annot.type === 'draw') return;
      const origin = drag.origin as { x: number; y: number };
      const cdx = clamp(dx, -origin.x, Math.max(0, W - origin.x - annot.w));
      const height = annot.type === 'text' ? 0 : annot.h;
      const cdy = clamp(dy, -origin.y, Math.max(0, H - origin.y - height));
      onUpdate(drag.id, { x: origin.x + cdx, y: origin.y + cdy } as Partial<Annot>);
      return;
    }

    if (drag.kind === 'shape') {
      if (drag.mode === 'line' || drag.mode === 'arrow') {
        onUpdate(drag.id, { x2: u, y2: v } as Partial<Annot>);
        return;
      }
      const x = Math.min(drag.start[0], u);
      const y = Math.min(drag.start[1], v);
      const w = Math.max(1, Math.abs(u - drag.start[0]));
      const h = Math.max(1, Math.abs(v - drag.start[1]));
      onUpdate(drag.id, clampToPage({ ...(annots.find((a) => a.id === drag.id) as Annot), x, y, w, h } as Annot) as Partial<Annot>);
      return;
    }

    if (drag.kind === 'draw') {
      const annot = annots.find((a) => a.id === drag.id);
      if (!annot || annot.type !== 'draw') return;
      const last = annot.points[annot.points.length - 1];
      if (last && Math.hypot(u - last[0], v - last[1]) < 0.9) return;
      onUpdate(drag.id, { points: [...annot.points, [u, v]] } as Partial<Annot>);
    }
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture may already be gone.
    }
    if (drag.kind === 'move' && drag.moved) {
      onCheckpoint(drag.before);
    }
    if (drag.kind === 'draw') {
      const annot = annots.find((a) => a.id === drag.id);
      if (annot && annot.type === 'draw' && annot.points.length < 2) {
        onUpdate(drag.id, { points: [...annot.points, annot.points[0]] } as Partial<Annot>);
      }
    }
  };

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (insertMode !== 'select') return;
    const target = event.target as Element;
    // Pointer capture on the page can retarget the double-click, so fall back
    // to the element actually under the cursor.
    let annotEl = target.closest('[data-annot-id]');
    if (!annotEl) {
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      annotEl = hit ? hit.closest('[data-annot-id]') : null;
    }
    const id = annotEl?.getAttribute('data-annot-id');
    if (!id) return;
    const annot = annots.find((a) => a.id === id);
    if (annot && (annot.type === 'text' || annot.type === 'note')) {
      onSelect(id);
      onEdit(id);
    }
  };

  const selectedAnnot = selectedId ? annots.find((a) => a.id === selectedId) : undefined;
  const actionPosition = (() => {
    if (!selectedAnnot) return null;
    if (selectedAnnot.type === 'line') {
      return {
        x: Math.max(selectedAnnot.x1, selectedAnnot.x2) * zoom,
        y: Math.min(selectedAnnot.y1, selectedAnnot.y2) * zoom,
      };
    }
    if (selectedAnnot.type === 'draw') {
      return {
        x: Math.max(...selectedAnnot.points.map((p) => p[0])) * zoom,
        y: Math.min(...selectedAnnot.points.map((p) => p[1])) * zoom,
      };
    }
    return { x: (selectedAnnot.x + selectedAnnot.w) * zoom, y: selectedAnnot.y * zoom };
  })();

  const cursorClass =
    insertMode === 'select'
      ? ''
      : insertMode === 'text'
        ? 'cursor-text'
        : insertMode === 'note'
          ? 'cursor-copy'
          : 'cursor-cross';

  return (
    <div
      className="pdf-page-shell"
      ref={(el) => {
        pageElRef.current = el;
        registerPage(meta.id, el);
      }}
      data-page-id={meta.id}
    >
      <div className="pdf-page-meta">
        <span>Page {position + 1}</span>
        <span>
          {Math.round(display.width)} × {Math.round(display.height)} pt
        </span>
      </div>
      <div
        className={`pdf-page-viewport ${cursorClass}`}
        style={{ width: pageW, height: pageH }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onDoubleClick={handleDoubleClick}
      >
        <canvas ref={canvasRef} className="pdf-canvas" aria-label={`Page ${position + 1}`} />
        {rendering && visible && (
          <div className="pdf-page-loading" aria-hidden="true">
            <span className="spinner-dot" />
            Rendering page {position + 1}
          </div>
        )}
        <div className="page-hit" aria-hidden="true" />

        <div className="annot-plane" style={planeStyle}>
          {/* Form field previews sit under the user's own annotations. */}
          {formOverlays.map((field) => (
            <div
              key={field.key}
              className={`form-overlay form-overlay-${field.kind} ${field.active ? 'is-active' : ''} ${
                field.text || field.checked ? 'has-value' : ''
              }`}
              style={{
                left: field.x * zoom,
                top: field.y * zoom,
                width: field.w * zoom,
                height: field.h * zoom,
                fontSize: Math.max(8, Math.min(field.h * zoom * 0.48, 14)) + 'px',
              }}
            >
              {field.kind === 'checkbox' ? (
                <span className={`form-check ${field.checked ? 'is-checked' : ''}`}>
                  {field.checked && (
                    <svg viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M2.2 6.2 4.8 8.7 9.8 3.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              ) : (
                <span className="form-value">{field.text}</span>
              )}
            </div>
          ))}

          {annots.map((a) => {
            const selected = a.id === selectedId;
            const cls = `annot ${selected ? 'is-selected' : ''}`;

            if (a.type === 'highlight') {
              return (
                <div
                  key={a.id}
                  data-annot-id={a.id}
                  className={`${cls} annot-highlight`}
                  style={{
                    left: a.x * zoom,
                    top: a.y * zoom,
                    width: a.w * zoom,
                    height: a.h * zoom,
                    background: hexToRgba(a.color, a.opacity),
                  }}
                />
              );
            }

            if (a.type === 'redact') {
              return (
                <div
                  key={a.id}
                  data-annot-id={a.id}
                  className={`${cls} annot-redact`}
                  style={{ left: a.x * zoom, top: a.y * zoom, width: a.w * zoom, height: a.h * zoom }}
                />
              );
            }

            if (a.type === 'shape') {
              return (
                <div
                  key={a.id}
                  data-annot-id={a.id}
                  className={`${cls} annot-shape`}
                  style={{
                    left: a.x * zoom,
                    top: a.y * zoom,
                    width: a.w * zoom,
                    height: a.h * zoom,
                    borderColor: a.stroke,
                    borderWidth: Math.max(1, a.strokeWidth * zoom),
                    borderStyle: 'solid',
                    borderRadius: a.shape === 'ellipse' ? '50%' : 0,
                    background: a.fill ? hexToRgba(a.fill, a.opacity) : 'transparent',
                    opacity: a.fill ? 1 : a.opacity,
                  }}
                />
              );
            }

            if (a.type === 'line') {
              const pad = Math.max(10, a.strokeWidth * 3);
              const minX = Math.min(a.x1, a.x2) - pad;
              const minY = Math.min(a.y1, a.y2) - pad;
              const width = Math.abs(a.x2 - a.x1) + pad * 2;
              const height = Math.abs(a.y2 - a.y1) + pad * 2;
              const markerId = `arrow-${a.id}`;
              return (
                <svg
                  key={a.id}
                  data-annot-id={a.id}
                  className={`${cls} annot-line`}
                  style={{ left: minX * zoom, top: minY * zoom, width: width * zoom, height: height * zoom }}
                  viewBox={`${minX} ${minY} ${width} ${height}`}
                  preserveAspectRatio="none"
                >
                  {a.shape === 'arrow' && (
                    <defs>
                      <marker
                        id={markerId}
                        viewBox="0 0 10 10"
                        refX="8.5"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto-start-reverse"
                        markerUnits="strokeWidth"
                      >
                        <path d="M0 0.8 L9 5 L0 9.2 z" fill={a.stroke} />
                      </marker>
                    </defs>
                  )}
                  <line
                    x1={a.x1}
                    y1={a.y1}
                    x2={a.x2}
                    y2={a.y2}
                    stroke={a.stroke}
                    strokeWidth={a.strokeWidth}
                    strokeLinecap="round"
                    markerEnd={a.shape === 'arrow' ? `url(#${markerId})` : undefined}
                    opacity={a.opacity}
                  />
                  <line
                    x1={a.x1}
                    y1={a.y1}
                    x2={a.x2}
                    y2={a.y2}
                    stroke="transparent"
                    strokeWidth={Math.max(14, a.strokeWidth + 8)}
                    strokeLinecap="round"
                    className="annot-hit"
                  />
                </svg>
              );
            }

            if (a.type === 'draw') {
              const points = a.points.map(([x, y]) => `${(x * zoom).toFixed(2)},${(y * zoom).toFixed(2)}`).join(' ');
              return (
                <svg key={a.id} data-annot-id={a.id} className={`${cls} annot-draw`} style={{ left: 0, top: 0, width: 1, height: 1 }}>
                  <polyline
                    points={points}
                    fill="none"
                    stroke={a.color}
                    strokeWidth={a.width * zoom}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={a.opacity}
                  />
                  <polyline points={points} fill="none" stroke="transparent" strokeWidth={Math.max(14, a.width * zoom + 8)} strokeLinecap="round" strokeLinejoin="round" className="annot-hit" />
                </svg>
              );
            }

            if (a.type === 'image') {
              return (
                <img
                  key={a.id}
                  data-annot-id={a.id}
                  src={a.dataUrl}
                  alt=""
                  draggable={false}
                  className={`${cls} annot-image`}
                  style={{
                    left: a.x * zoom,
                    top: a.y * zoom,
                    width: a.w * zoom,
                    height: a.h * zoom,
                    opacity: a.opacity,
                  }}
                />
              );
            }

            if (a.type === 'text') {
              const style: CSSProperties = {
                left: a.x * zoom,
                top: a.y * zoom,
                width: a.w * zoom,
                fontSize: a.fontSize * zoom,
                lineHeight: 1.28,
                fontFamily: FONT_CSS[a.font],
                color: a.color,
              };
              if (editingId === a.id) {
                return (
                  <EditingTextArea
                    key={a.id}
                    className="annot-text"
                    style={style}
                    value={a.text}
                    onChange={(value) => onUpdate(a.id, { text: value } as Partial<Annot>)}
                    onBlur={() => onEdit(null)}
                  />
                );
              }
              return (
                <div key={a.id} data-annot-id={a.id} className={`${cls} annot-text`} style={style}>
                  {a.text || ' '}
                </div>
              );
            }

            // Sticky note
            const noteStyle: CSSProperties = {
              left: a.x * zoom,
              top: a.y * zoom,
              width: a.w * zoom,
              height: a.h * zoom,
              padding: 8 * zoom,
              fontSize: 9.5 * zoom,
              lineHeight: 1.34,
              background: `linear-gradient(160deg, #f9d36e 0%, ${a.color} 62%, #e6a42f 100%)`,
            };
            const noteClass = `${cls} annot-note`;
            if (editingId === a.id) {
              return (
                <EditingTextArea
                  key={a.id}
                  className={noteClass}
                  style={noteStyle}
                  value={a.text}
                  onChange={(value) => onUpdate(a.id, { text: value } as Partial<Annot>)}
                  onBlur={() => onEdit(null)}
                />
              );
            }
            return (
              <div key={a.id} data-annot-id={a.id} className={noteClass} style={noteStyle}>
                {a.text || 'New note'}
              </div>
            );
          })}

          {selectedAnnot && actionPosition && editingId !== selectedAnnot.id && (
            <div
              className="annot-actions"
              style={{ left: actionPosition.x, top: Math.max(6, actionPosition.y - 34) }}
              onPointerDown={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
            >
              {(selectedAnnot.type === 'text' || selectedAnnot.type === 'note') && (
                <button
                  type="button"
                  title="Edit text (or double-click)"
                  aria-label="Edit text"
                  onClick={() => onEdit(selectedAnnot.id)}
                >
                  <Pencil size={12.5} />
                </button>
              )}
              <button
                type="button"
                title="Duplicate"
                aria-label="Duplicate"
                onClick={() => onDuplicate(selectedAnnot.id)}
              >
                <Copy size={12.5} />
              </button>
              <button
                type="button"
                title="Delete (Del)"
                aria-label="Delete"
                className="is-danger"
                onClick={() => onDelete(selectedAnnot.id)}
              >
                <Trash2 size={12.5} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
