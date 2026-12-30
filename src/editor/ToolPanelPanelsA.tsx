import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Copy,
  FilePlus2,
  FlipHorizontal2,
  FlipVertical2,
  GripVertical,
  Highlighter,
  Image as ImageIcon,
  Images,
  Info,
  LoaderCircle,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  PenLine,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Square,
  StickyNote,
  TextCursorInput,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  FontKey,
  PageMeta,
} from '../types';
import {
  parsePageSelection,
} from '../lib/geometry';
import {
  TEXT_COLORS,
  HIGHLIGHT_COLORS,
  PEN_COLORS,
  SHAPE_STROKES,
  SHAPE_FILLS,
  ToolTile,
  SwatchRow,
  RangeField,
  ActiveBanner,
  PanelTabs,
} from './ToolPanelShared';
import type { ToolPanelProps } from './ToolPanelShared';

/* ------------------------------------------------------------- Edit panel */

export function EditPanel(props: ToolPanelProps) {
  const imageInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const { insertMode, textStyle, shapeStyle } = props;
  const selectedImage = props.selectedAnnot?.type === 'image' ? props.selectedAnnot : null;
  const selectedImageId = selectedImage?.id;
  const [tab, setTab] = useState<'add' | 'text' | 'shapes' | 'image'>('add');

  useEffect(() => {
    if (selectedImageId) setTab('image');
  }, [selectedImageId]);

  const rotateBy = (delta: number) => {
    if (!selectedImage) return;
    const next = ((selectedImage.rotation ?? 0) + delta + 360) % 360;
    props.onUpdateSelectedImage({ rotation: next }, true);
  };

  return (
    <>
      <p className="panel-intro">
        Rewrite original text, add a text box, shape, or image, or select a placed image to resize
        and restyle it.
      </p>
      <PanelTabs
        tabs={[
          { id: 'add', label: 'Add' },
          { id: 'text', label: 'Text' },
          { id: 'shapes', label: 'Shapes' },
          { id: 'image', label: 'Image' },
        ]}
        value={tab}
        onChange={setTab}
        label="Edit sections"
      />

      {tab === 'add' && (
        <>
          {insertMode !== 'select' && (
            <ActiveBanner>
              {insertMode === 'image'
                ? 'Click the page to place your image.'
                : insertMode === 'text'
                  ? 'Click the page to add a text box.'
                  : insertMode === 'pdftext'
                    ? 'Click any line of original text on the page to rewrite it.'
                    : 'Drag on the page to draw. Press Esc when finished.'}{' '}
              <kbd>Esc</kbd> to stop
            </ActiveBanner>
          )}

          <div className="tool-grid">
            <ToolTile icon={<MousePointer2 size={17} />} label="Select" active={insertMode === 'select'} onClick={() => props.onSetInsertMode('select')} />
            <ToolTile icon={<TextCursorInput size={17} />} label="Edit text" active={insertMode === 'pdftext'} onClick={() => props.onSetInsertMode('pdftext')} />
            <ToolTile icon={<Type size={17} />} label="New text" active={insertMode === 'text'} onClick={() => props.onSetInsertMode('text')} />
            <ToolTile
              icon={<ImageIcon size={17} />}
              label="Image"
              active={insertMode === 'image'}
              onClick={() => (props.pendingImage ? props.onSetInsertMode('image') : imageInput.current?.click())}
            />
            <ToolTile icon={<Square size={17} />} label="Rectangle" active={insertMode === 'rect'} onClick={() => props.onSetInsertMode('rect')} />
            <ToolTile icon={<Circle size={17} />} label="Ellipse" active={insertMode === 'ellipse'} onClick={() => props.onSetInsertMode('ellipse')} />
            <ToolTile icon={<Minus size={17} />} label="Line" active={insertMode === 'line'} onClick={() => props.onSetInsertMode('line')} />
            <ToolTile icon={<MoveUpRight size={17} />} label="Arrow" active={insertMode === 'arrow'} onClick={() => props.onSetInsertMode('arrow')} />
            <ToolTile icon={<Pencil size={17} />} label="Draw" active={insertMode === 'draw'} onClick={() => props.onSetInsertMode('draw')} />
          </div>
          <input
            ref={imageInput}
            type="file"
            accept="image/png,image/jpeg"
            className="visually-hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) props.onPickImage(file);
            }}
          />

          {props.pendingImage && (
            <div className="pending-card">
              <img src={props.pendingImage.dataUrl} alt="Image ready to place" />
              <div>
                <strong>Image ready</strong>
                <span>{insertMode === 'image' ? 'Click the page to place it.' : 'Choose Image again to place it.'}</span>
              </div>
              <button
                type="button"
                className="mini-btn"
                onClick={() => {
                  props.onClearPendingImage();
                  if (insertMode === 'image') props.onSetInsertMode('select');
                }}
              >
                Remove
              </button>
            </div>
          )}

          <div className="tip-card">
            <Pencil size={15} />
            <p>
              <strong>Rewrite original text:</strong> choose Edit text, then click a line. Lume covers
              the old line and writes your words in the same place. To restore it, select the line and
              press <kbd>Del</kbd>. Click a placed image to resize, rotate, flip, or replace it.
            </p>
          </div>
        </>
      )}

      {tab === 'text' && (
        <div className="panel-section">
          <h3>Text style</h3>
          <p className="section-hint">
            {props.selectedAnnot?.type === 'text' || props.selectedAnnot?.type === 'pdftext'
              ? 'These settings apply to the next text you add. Select a text item to edit its words.'
              : 'Used for the next text box you add.'}
          </p>
          <div className="seg-control" role="group" aria-label="Text typeface">
            {(
              [
                ['sans', 'Sans'],
                ['serif', 'Serif'],
                ['hand', 'Hand'],
              ] as Array<[FontKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={textStyle.font === key ? 'is-active' : ''}
                onClick={() => props.onTextStyle({ ...textStyle, font: key })}
              >
                <span className={`typeface-sample typeface-${key}`}>Aa</span>
                {label}
              </button>
            ))}
          </div>
          <div className="field-row">
            <span className="field-label">Color</span>
            <SwatchRow colors={TEXT_COLORS} value={textStyle.color} onChange={(color) => color && props.onTextStyle({ ...textStyle, color })} />
          </div>
          <RangeField
            label="Size"
            value={textStyle.fontSize}
            min={9}
            max={48}
            step={1}
            suffix=" pt"
            onChange={(fontSize) => props.onTextStyle({ ...textStyle, fontSize })}
          />
        </div>
      )}

      {tab === 'shapes' && (
        <div className="panel-section">
          <h3>Shape style</h3>
          <p className="section-hint">For rectangles, ellipses, lines, and arrows.</p>
          <div className="field-row">
            <span className="field-label">Stroke</span>
            <SwatchRow colors={SHAPE_STROKES} value={shapeStyle.stroke} onChange={(stroke) => stroke && props.onShapeStyle({ ...shapeStyle, stroke })} />
          </div>
          <div className="field-row">
            <span className="field-label">Fill</span>
            <SwatchRow
              colors={SHAPE_FILLS}
              value={shapeStyle.fill}
              allowClear
              onChange={(fill) => props.onShapeStyle({ ...shapeStyle, fill })}
            />
          </div>
          <RangeField
            label="Stroke width"
            value={shapeStyle.strokeWidth}
            min={1}
            max={10}
            step={0.5}
            suffix=" pt"
            onChange={(strokeWidth) => props.onShapeStyle({ ...shapeStyle, strokeWidth })}
          />
          <RangeField
            label="Opacity"
            value={shapeStyle.opacity}
            min={0.15}
            max={1}
            step={0.05}
            onChange={(opacity) => props.onShapeStyle({ ...shapeStyle, opacity })}
          />
        </div>
      )}

      {tab === 'image' && (
        selectedImage ? (
          <div className="panel-section selected-image-section">
            <h3>Selected image</h3>
            <p className="section-hint">
              Drag the corner squares to resize. Drag the round handle above to rotate. Hold Shift
              while rotating to snap to 15°.
            </p>
            <div className="image-tool-row">
              <button type="button" className="soft-btn" title="Rotate left 90°" onClick={() => rotateBy(-90)}>
                <RotateCcw size={14} /> 90°
              </button>
              <button type="button" className="soft-btn" title="Rotate right 90°" onClick={() => rotateBy(90)}>
                <RotateCw size={14} /> 90°
              </button>
              <button
                type="button"
                className={`soft-btn ${selectedImage.flipH ? 'is-on' : ''}`}
                title="Flip horizontally"
                aria-pressed={Boolean(selectedImage.flipH)}
                onClick={() => props.onUpdateSelectedImage({ flipH: !selectedImage.flipH }, true)}
              >
                <FlipHorizontal2 size={14} /> Flip H
              </button>
              <button
                type="button"
                className={`soft-btn ${selectedImage.flipV ? 'is-on' : ''}`}
                title="Flip vertically"
                aria-pressed={Boolean(selectedImage.flipV)}
                onClick={() => props.onUpdateSelectedImage({ flipV: !selectedImage.flipV }, true)}
              >
                <FlipVertical2 size={14} /> Flip V
              </button>
            </div>
            <RangeField
              label="Opacity"
              value={Math.round(selectedImage.opacity * 100) / 100}
              min={0.15}
              max={1}
              step={0.05}
              onChange={(opacity) => props.onUpdateSelectedImage({ opacity })}
            />
            <div className="image-replace-row">
              <button type="button" className="soft-btn" onClick={() => replaceInput.current?.click()}>
                <RefreshCw size={14} /> Replace image
              </button>
              <button
                type="button"
                className="soft-btn"
                onClick={() =>
                  props.onUpdateSelectedImage({ rotation: 0, flipH: false, flipV: false, opacity: 1 }, true)
                }
              >
                Reset
              </button>
            </div>
            <input
              ref={replaceInput}
              type="file"
              accept="image/png,image/jpeg"
              className="visually-hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) props.onReplaceImage(file);
              }}
            />
          </div>
        ) : (
          <div className="empty-panel compact-empty">
            <span className="empty-icon">
              <ImageIcon size={22} />
            </span>
            <h3>No image selected</h3>
            <p>
              Place an image from the Add tab, then click it on the page to resize, rotate, flip,
              fade, or replace it.
            </p>
          </div>
        )
      )}
    </>
  );
}

/* --------------------------------------------------------- Annotate panel */

export function AnnotatePanel(props: ToolPanelProps) {
  const { insertMode, drawStyle } = props;
  const [tab, setTab] = useState<'tools' | 'highlight' | 'pen'>('tools');

  return (
    <>
      <p className="panel-intro">
        Highlight, draw, and leave notes for the people who read this next. Everything stays
        editable until you download.
      </p>
      <PanelTabs
        tabs={[
          { id: 'tools', label: 'Tools' },
          { id: 'highlight', label: 'Highlighter' },
          { id: 'pen', label: 'Pen' },
        ]}
        value={tab}
        onChange={setTab}
        label="Annotate sections"
      />

      {tab === 'tools' && (
        <>
          {insertMode !== 'select' && (
            <ActiveBanner>
              {insertMode === 'draw'
                ? 'Draw freely on the page.'
                : insertMode === 'highlight'
                  ? 'Drag across the text you want to highlight.'
                  : insertMode === 'note' || insertMode === 'text'
                    ? 'Click the page to drop it in.'
                    : 'Drag on the page to draw.'}{' '}
              <kbd>Esc</kbd> to stop
            </ActiveBanner>
          )}

          <div className="tool-grid">
            <ToolTile icon={<MousePointer2 size={17} />} label="Select" active={insertMode === 'select'} onClick={() => props.onSetInsertMode('select')} />
            <ToolTile icon={<Highlighter size={17} />} label="Highlight" active={insertMode === 'highlight'} onClick={() => props.onSetInsertMode('highlight')} />
            <ToolTile icon={<StickyNote size={17} />} label="Note" active={insertMode === 'note'} onClick={() => props.onSetInsertMode('note')} />
            <ToolTile icon={<PenLine size={17} />} label="Freehand" active={insertMode === 'draw'} onClick={() => props.onSetInsertMode('draw')} />
            <ToolTile icon={<Type size={17} />} label="Text" active={insertMode === 'text'} onClick={() => props.onSetInsertMode('text')} />
            <ToolTile icon={<Square size={17} />} label="Box" active={insertMode === 'rect'} onClick={() => props.onSetInsertMode('rect')} />
          </div>

          <div className="tip-card">
            <StickyNote size={15} />
            <p>
              <strong>Notes stay visible.</strong> Unlike a comment that hides in a sidebar, a Lume note
              is a real card on the page and exports with your PDF.
            </p>
          </div>
        </>
      )}

      {tab === 'highlight' && (
        <div className="panel-section">
          <h3>Highlighter</h3>
          <p className="section-hint">Pick a color and drag across text on the page.</p>
          <div className="field-row">
            <span className="field-label">Color</span>
            <SwatchRow colors={HIGHLIGHT_COLORS} value={props.highlightColor} onChange={(color) => color && props.onHighlightColor(color)} />
          </div>
          <RangeField
            label="Opacity"
            value={props.highlightOpacity}
            min={0.15}
            max={0.8}
            step={0.05}
            onChange={props.onHighlightOpacity}
          />
          <div className="highlight-preview" style={{ background: props.highlightColor, opacity: 0.45 + props.highlightOpacity * 0.45 }}>
            Payment terms: Net 30 from the invoice date.
          </div>
        </div>
      )}

      {tab === 'pen' && (
        <div className="panel-section">
          <h3>Pen</h3>
          <p className="section-hint">Settings for the Freehand tool.</p>
          <div className="field-row">
            <span className="field-label">Ink</span>
            <SwatchRow colors={PEN_COLORS} value={drawStyle.color} onChange={(color) => color && props.onDrawStyle({ ...drawStyle, color })} />
          </div>
          <RangeField
            label="Width"
            value={drawStyle.width}
            min={1}
            max={10}
            step={0.5}
            suffix=" pt"
            onChange={(width) => props.onDrawStyle({ ...drawStyle, width })}
          />
        </div>
      )}
    </>
  );
}

/* --------------------------------------------------------- Organize panel */

function PageThumb({ pdfDoc, meta }: { pdfDoc: PDFDocumentProxy | null; meta: PageMeta }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    setReady(false);
    (async () => {
      try {
        const page = await pdfDoc.getPage(meta.index + 1);
        const base = page.getViewport({ scale: 1, rotation: meta.rotation });
        const cssWidth = 154;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr, rotation: meta.rotation });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, viewport }).promise;
        if (!cancelled) setReady(true);
      } catch {
        // A cancelled thumbnail render is harmless.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, meta.index, meta.rotation]);

  return (
    <div className={`page-thumb ${ready ? 'is-ready' : ''}`}>
      <canvas ref={canvasRef} />
    </div>
  );
}

export function OrganizePanel(props: ToolPanelProps) {
  const pdfInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [range, setRange] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [rangeError, setRangeError] = useState('');
  const [tab, setTab] = useState<'pages' | 'tools'>('pages');

  async function extract() {
    const positions = parsePageSelection(range, props.pages.length);
    if (!positions.length) {
      setRangeError('Enter pages like 1-3 or 2, 4.');
      return;
    }
    setRangeError('');
    setExtracting(true);
    try {
      await props.onExtractPages(positions);
    } finally {
      setExtracting(false);
    }
  }

  return (
    <>
      <input
        ref={pdfInput}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="visually-hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) void props.onAddPdfs(files);
        }}
      />
      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        className="visually-hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) void props.onAddImages(files);
        }}
      />

      <p className="panel-intro">
        Reorder, rotate, copy, or remove pages. Merge new files or extract a range from the Add &
        extract tab.
      </p>
      <PanelTabs
        tabs={[
          { id: 'pages', label: 'Pages' },
          { id: 'tools', label: 'Add & extract' },
        ]}
        value={tab}
        onChange={setTab}
        label="Organize sections"
      />

      {tab === 'pages' && (
        <>
          <div className="organize-summary">
            <div>
              <strong>{props.pages.length}</strong>
              <span>{props.pages.length === 1 ? 'page' : 'pages'} in this document</span>
            </div>
          </div>
          <div className="page-list">
        {props.pages.map((meta, position) => (
          <div
            key={meta.id}
            className={`page-card ${dragId === meta.id ? 'is-dragging' : ''} ${overId === meta.id ? 'is-over' : ''} ${
              props.currentPosition === position ? 'is-current' : ''
            }`}
            draggable
            onDragStart={(event) => {
              setDragId(meta.id);
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', meta.id);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (dragId && dragId !== meta.id) setOverId(meta.id);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragId && dragId !== meta.id) props.onReorderPage(dragId, meta.id);
              setDragId(null);
              setOverId(null);
            }}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
          >
            <div className="page-card-top">
              <span className="drag-handle" title="Drag to reorder">
                <GripVertical size={15} />
              </span>
              <button type="button" className="page-number" onClick={() => props.onJumpToPosition(position)}>
                Page {position + 1}
              </button>
              <span className="page-annot-count">
                {props.annotCounts[meta.id] ? `${props.annotCounts[meta.id]} edit${props.annotCounts[meta.id] === 1 ? '' : 's'}` : 'Clean'}
              </span>
            </div>
            <button type="button" className="page-thumb-btn" onClick={() => props.onJumpToPosition(position)} aria-label={`Go to page ${position + 1}`}>
              <PageThumb pdfDoc={props.pdfDoc} meta={meta} />
            </button>
            <div className="page-actions">
              <button type="button" title="Move up" aria-label="Move page up" disabled={position === 0} onClick={() => props.onMovePage(meta.id, -1)}>
                <ArrowUp size={14} />
              </button>
              <button type="button" title="Move down" aria-label="Move page down" disabled={position === props.pages.length - 1} onClick={() => props.onMovePage(meta.id, 1)}>
                <ArrowDown size={14} />
              </button>
              <button type="button" title="Rotate left" aria-label="Rotate page left" onClick={() => props.onRotatePage(meta.id, -90)}>
                <RotateCcw size={14} />
              </button>
              <button type="button" title="Rotate right" aria-label="Rotate page right" onClick={() => props.onRotatePage(meta.id, 90)}>
                <RotateCw size={14} />
              </button>
              <button type="button" title="Duplicate page" aria-label="Duplicate page" onClick={() => props.onDuplicatePage(meta.id)}>
                <Copy size={14} />
              </button>
              <button
                type="button"
                title="Delete page"
                aria-label="Delete page"
                className="is-danger"
                disabled={props.pages.length <= 1}
                onClick={() => props.onDeletePage(meta.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
          </div>
        </>
      )}

      {tab === 'tools' && (
        <>
          <div className="panel-section">
            <h3>Add pages</h3>
            <p className="section-hint">
              Merge PDFs or turn PNG and JPG images into pages. New content is added after the last
              page.
            </p>
            <div className="organize-add organize-add-stack">
              <button type="button" className="soft-btn soft-btn-wide" disabled={props.busy} onClick={() => pdfInput.current?.click()}>
                <FilePlus2 size={15} /> Merge PDFs
              </button>
              <button type="button" className="soft-btn soft-btn-wide" disabled={props.busy} onClick={() => imageInput.current?.click()}>
                <Images size={15} /> Add images as pages
              </button>
            </div>
          </div>

          <div className="panel-section">
            <h3>Extract pages</h3>
            <p className="section-hint">Download just the pages you name. Your full document stays as it is.</p>
            <div className="inline-field">
              <input
                type="text"
                value={range}
                onChange={(event) => setRange(event.target.value)}
                placeholder="e.g. 1-3, 5"
                aria-label="Pages to extract"
              />
              <button type="button" className="btn btn-ink btn-small" disabled={extracting} onClick={() => void extract()}>
                {extracting ? <LoaderCircle size={14} className="spin" /> : <Scissors size={14} />}
                Extract
              </button>
            </div>
            {rangeError && <p className="field-error">{rangeError}</p>}
          </div>

          <div className="tip-card">
            <Info size={15} />
            <p>
              <strong>Merging:</strong> new PDFs are added after the last page. Annotations stay attached
              to their own pages when you reorder.
            </p>
          </div>
        </>
      )}
    </>
  );
}
