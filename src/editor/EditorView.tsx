import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Command,
  Download,
  FileText,
  LayoutGrid,
  LoaderCircle,
  Lock,
  Maximize,
  PanelLeftOpen,
  Redo2,
  Search,
  Sparkles,
  Undo2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import PageView, { type FormOverlayItem } from './PageView';
import ToolPanel, { type ToolPanelProps } from './ToolPanel';
import type {
  Annot,
  AppSettings,
  DocState,
  DrawStyle,
  InsertMode,
  PageMeta,
  PdfTextSpan,
  TextStyle,
  ToolId,
} from '../types';
import {
  TOOL_ICONS,
  TOOL_LABELS,
  TOOL_ORDER,
} from './EditorCore';

export interface EditorViewProps {
  status: 'loading' | 'ready' | 'error';
  loadMessage: string;
  loadError: string;
  onExit: () => void;
  history: { past: DocState[]; future: DocState[] };
  undo: () => void;
  redo: () => void;
  fileName: string;
  pages: PageMeta[];
  annots: Annot[];
  pdfDoc: PDFDocumentProxy | null;
  selectedId: string | null;
  editingId: string | null;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string | null) => void;
  insertMode: InsertMode;
  setInsertMode: (mode: InsertMode) => void;
  textStyle: TextStyle;
  highlightColor: string;
  highlightOpacity: number;
  drawStyle: DrawStyle;
  shapeStyle: { stroke: string; fill: string | null; strokeWidth: number; opacity: number };
  pendingImage: { dataUrl: string; width: number; height: number } | null;
  signature: { dataUrl: string; width: number; height: number } | null;
  settings: AppSettings;
  pdfTextFor: (meta: PageMeta) => PdfTextSpan[];
  textEditable: boolean;
  formOverlaysFor: (meta: PageMeta) => FormOverlayItem[];
  getDocState: () => DocState;
  handleEdit: (id: string | null, baseline?: DocState) => void;
  addAnnot: (annot: Annot) => void;
  updateAnnot: (id: string, patch: Partial<Annot>, history?: boolean) => void;
  checkpoint: (before: DocState) => void;
  deleteAnnot: (id: string) => void;
  duplicateAnnot: (id: string) => void;
  handlePlaced: () => void;
  registerPage: (id: string, el: HTMLDivElement | null) => void;
  zoom: number;
  zoomPercent: number;
  fitWidth: () => void;
  zoomBy: (delta: number) => void;
  currentPosition: number;
  jumpToPosition: (position: number, smooth?: boolean) => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean | ((open: boolean) => boolean)) => void;
  activeTool: ToolId;
  selectTool: (tool: ToolId) => void;
  openAsk: () => void;
  toggleSearch: () => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchMatches: Array<{ id: string; position: number; before: string; match: string; after: string }>;
  handleDownload: () => Promise<void>;
  busyDownload: boolean;
  downloadLabel: string;
  pdfPassword: string;
  panelProps: ToolPanelProps;
  displayLabel: string | null;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  canvasAreaRef: React.RefObject<HTMLDivElement | null>;
  handleScroll: () => void;
  toast: { id: number; message: string; tone: 'info' | 'error' } | null;
  setToast: (toast: { id: number; message: string; tone: 'info' | 'error' } | null) => void;
  paletteOpen: boolean;
  closePalette: () => void;
  paletteInputRef: React.RefObject<HTMLInputElement | null>;
  paletteQuery: string;
  setPaletteQuery: (query: string) => void;
  paletteIndex: number;
  setPaletteIndex: (index: number | ((index: number) => number)) => void;
  commands: Array<{ label: string; hint: string; run: () => void }>;
  runCommand: (index: number) => void;
}

export default function EditorView({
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
  pdfTextFor,
  textEditable,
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
}: EditorViewProps) {
  const pageTabsRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(settings.pageLayout);
  const activePage = pages.length ? Math.min(Math.max(currentPosition, 0), pages.length - 1) : 0;

  // Moving between single-page tabs and scrolling keeps the reader on the same page.
  useEffect(() => {
    if (layoutRef.current === settings.pageLayout) return;
    layoutRef.current = settings.pageLayout;
    if (settings.pageLayout === 'tabs') {
      scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const frame = window.requestAnimationFrame(() => jumpToPosition(currentPosition));
    return () => window.cancelAnimationFrame(frame);
  }, [settings.pageLayout, currentPosition, jumpToPosition, scrollRef]);

  // Keep the active page tab visible in the horizontal strip.
  useEffect(() => {
    const strip = pageTabsRef.current;
    if (!strip) return;
    const active = strip.querySelector<HTMLElement>('.page-tab.is-active');
    if (!active) return;
    const left = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: settings.reduceMotion ? 'auto' : 'smooth' });
  }, [activePage, settings.pageLayout, settings.reduceMotion, pages.length]);

  if (status === 'loading') {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <Logo />
          <div className="boot-pages" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <h1>Opening your PDF</h1>
          <p>{loadMessage}</p>
          <div className="boot-loading">
            <LoaderCircle size={15} className="spin" /> Reading on this device. Nothing is uploaded.
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="boot-screen">
        <div className="boot-card boot-card-error">
          <Logo />
          <span className="boot-error-icon">
            <AlertTriangle size={24} />
          </span>
          <h1>We could not open that file</h1>
          <p>{loadError || 'Something went wrong while reading the PDF.'}</p>
          <div className="boot-error-actions">
            <button type="button" className="btn btn-ink btn-large" onClick={onExit}>
              <ArrowLeft size={17} /> Back to home
            </button>
          </div>
          <span className="boot-error-hint">Tip: if the PDF is password-protected, unlock it first. Lume opens standard PDFs.</span>
        </div>
      </div>
    );
  }



  const renderedPages =
    settings.pageLayout === 'tabs'
      ? activePage >= 0 && pages[activePage]
        ? [{ meta: pages[activePage], position: activePage }]
        : []
      : pages.map((meta, position) => ({ meta, position }));

  return (
    <div className={`editor density-${settings.density} motion-${settings.reduceMotion ? 'reduced' : 'full'}`}>
      <header className="editor-top">
        <div className="top-left">
          <button type="button" className="top-logo" onClick={onExit} title="Back to home" aria-label="Back to Lume PDF home">
            <Logo compact />
          </button>
          <div className="top-file">
            <span className="top-file-name" title={fileName}>
              {fileName}
            </span>
            <span className="top-file-meta">
              <CloudOff size={11} /> On-device · {pages.length} {pages.length === 1 ? 'page' : 'pages'}
            </span>
          </div>
        </div>

        <div className="top-actions">
          <div className="history-group">
            <button type="button" className="icon-btn" onClick={undo} disabled={!history.past.length} title="Undo (Ctrl+Z)" aria-label="Undo">
              <Undo2 size={17} />
            </button>
            <button type="button" className="icon-btn" onClick={redo} disabled={!history.future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
              <Redo2 size={17} />
            </button>
          </div>
          <button type="button" className={`top-btn top-search-btn ${searchOpen ? 'is-active' : ''}`} onClick={toggleSearch} title="Search this PDF (Ctrl+F)">
            <Search size={15} />
            <span>Search</span>
            <kbd>⌘F</kbd>
          </button>
          <button type="button" className={`top-btn top-ask-btn ${activeTool === 'ask' && panelOpen ? 'is-active' : ''}`} onClick={openAsk} title="Ask this PDF">
            <Sparkles size={15} />
            <span>Ask Lume</span>
          </button>
          <button type="button" className="btn btn-accent btn-download" onClick={() => void handleDownload()} disabled={busyDownload} title="Download edited PDF (Ctrl+S)">
            {busyDownload ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}
            <span>{downloadLabel}</span>
            {!busyDownload && pdfPassword && <Lock size={12} />}
          </button>
        </div>

        {searchOpen && (
          <div className="search-pop" role="dialog" aria-label="Search in PDF">
            <div className="search-pop-head">
              <Search size={15} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchMatches[0]) {
                    jumpToPosition(searchMatches[0].position);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }
                }}
                placeholder="Search the text of this PDF…"
                aria-label="Search text"
              />
              <button
                type="button"
                className="panel-close"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                aria-label="Close search"
              >
                <X size={16} />
              </button>
            </div>
            <div className="search-results">
              {searchQuery.trim().length < 2 && <p className="search-hint">Type at least two characters. Searches the readable text of every page.</p>}
              {searchQuery.trim().length >= 2 && searchMatches.length === 0 && (
                <p className="search-hint">No matches in the readable text. If this is a scan, run OCR in Convert first.</p>
              )}
              {searchMatches.map((match) => (
                <button
                  key={match.id}
                  type="button"
                  className="search-result"
                  onClick={() => {
                    jumpToPosition(match.position);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                >
                  <span className="search-page">p. {match.position + 1}</span>
                  <span className="search-snippet">
                    {match.before}
                    <mark>{match.match}</mark>
                    {match.after}
                  </span>
                </button>
              ))}
            </div>
            {searchMatches.length > 0 && (
              <div className="search-pop-foot">
                {searchMatches.length} {searchMatches.length === 1 ? 'match' : 'matches'} · Enter jumps to the first
              </div>
            )}
          </div>
        )}
      </header>

      <div className="workspace-tabs" aria-label="Workspace tools">
        <div className="workspace-tab-scroll" role="tablist" aria-label="PDF tools">
          {TOOL_ORDER.filter((tool) => tool !== 'settings').map((tool) => {
            const Icon = TOOL_ICONS[tool];
            const active = activeTool === tool && panelOpen;
            return (
              <button
                key={tool}
                type="button"
                role="tab"
                aria-selected={active}
                className={`workspace-tab ${active ? 'is-active' : ''}`}
                onClick={() => selectTool(tool)}
                title={`${TOOL_LABELS[tool]}${tool === 'ask' ? ' — on-device assistant' : ''}`}
              >
                <Icon size={15} strokeWidth={2} />
                <span>{tool === 'ask' ? 'Ask' : TOOL_LABELS[tool]}</span>
              </button>
            );
          })}
        </div>
        {(() => {
          const Icon = TOOL_ICONS.settings;
          const active = activeTool === 'settings' && panelOpen;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={active}
              className={`workspace-tab workspace-tab-settings ${active ? 'is-active' : ''}`}
              onClick={() => selectTool('settings')}
              title="Settings"
            >
              <Icon size={15} strokeWidth={2} />
              <span>Settings</span>
            </button>
          );
        })()}
      </div>

      <div className="editor-body">
        {panelOpen && <ToolPanel {...panelProps} />}

        <main
          className={`canvas-area ${
            settings.pageLayout === 'tabs' ? 'has-page-tabs page-layout-tabs' : 'page-layout-scroll'
          }`}
          ref={canvasAreaRef}
        >
          <div className="canvas-bg" aria-hidden="true" />

          {settings.pageLayout === 'tabs' && (
            <div className="page-tabs-bar">
              <div className="page-tabs" role="tablist" aria-label="Pages" ref={pageTabsRef}>
                {pages.map((meta, position) => (
                  <button
                    key={meta.id}
                    type="button"
                    role="tab"
                    aria-selected={position === activePage}
                    className={`page-tab ${position === activePage ? 'is-active' : ''}`}
                    onClick={() => jumpToPosition(position)}
                    title={`Go to page ${position + 1}`}
                  >
                    <span>Page {position + 1}</span>
                  </button>
                ))}
              </div>
              <span className="page-tabs-count">
                {activePage + 1} / {pages.length}
              </span>
            </div>
          )}

          <div className="canvas-hud">
            {(!panelOpen || displayLabel) && (
              <div className="hud-left">
                {!panelOpen && (
                  <button type="button" className="hud-btn" onClick={() => setPanelOpen(true)} title="Show tool panel">
                    <PanelLeftOpen size={15} />
                    <span>Tools</span>
                  </button>
                )}
                {displayLabel && (
                  <div className={`insert-pill ${insertMode !== 'select' ? 'is-active' : ''}`}>
                    <span>{displayLabel}</span>
                    {insertMode !== 'select' && (
                      <button
                        type="button"
                        onClick={() => {
                          setInsertMode('select');
                          setEditingId(null);
                        }}
                      >
                        Done <kbd>Esc</kbd>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="hud-right">
              <span className="hud-local">
                <CloudOff size={12} /> Private session
              </span>
            </div>
          </div>

          <div className="pages-scroll" ref={scrollRef} onScroll={settings.pageLayout === 'scroll' ? handleScroll : undefined}>
            <div className="pages-stack">
              {renderedPages.map(({ meta, position }) => (
                <PageView
                  key={meta.id}
                  pdfDoc={pdfDoc as PDFDocumentProxy}
                  meta={meta}
                  position={position}
                  zoom={zoom}
                  annots={annots.filter((a) => a.pageId === meta.id)}
                  selectedId={selectedId}
                  editingId={editingId}
                  insertMode={insertMode}
                  textStyle={textStyle}
                  highlightColor={highlightColor}
                  highlightOpacity={highlightOpacity}
                  drawStyle={drawStyle}
                  shapeStyle={shapeStyle}
                  pendingImage={pendingImage}
                  pendingSignature={signature}
                  pdfTextSpans={pdfTextFor(meta)}
                  textEditable={textEditable}
                  formOverlays={formOverlaysFor(meta)}
                  getDocState={getDocState}
                  onSelect={setSelectedId}
                  onEdit={handleEdit}
                  onAdd={addAnnot}
                  onUpdate={updateAnnot}
                  onCheckpoint={checkpoint}
                  onDelete={deleteAnnot}
                  onDuplicate={duplicateAnnot}
                  onPlaced={handlePlaced}
                  registerPage={registerPage}
                />
              ))}
              {settings.pageLayout === 'scroll' && (
                <div className="pages-end">
                  <span className="pages-end-line" />
                  <span>
                    End of document · {pages.length} {pages.length === 1 ? 'page' : 'pages'}
                  </span>
                  <span className="pages-end-line" />
                </div>
              )}
            </div>
          </div>

          <div className="zoom-dock" role="toolbar" aria-label="Page and zoom controls">
            <button type="button" onClick={() => jumpToPosition(currentPosition - 1)} disabled={currentPosition <= 0} title="Previous page" aria-label="Previous page">
              <ChevronLeft size={16} />
            </button>
            <span className="zoom-page">
              <strong>{currentPosition + 1}</strong> / {pages.length}
            </span>
            <button type="button" onClick={() => jumpToPosition(currentPosition + 1)} disabled={currentPosition >= pages.length - 1} title="Next page" aria-label="Next page">
              <ChevronRight size={16} />
            </button>
            <span className="zoom-divider" />
            <button type="button" onClick={() => zoomBy(-0.15)} title="Zoom out" aria-label="Zoom out">
              <ZoomOut size={16} />
            </button>
            <button type="button" className="zoom-percent" onClick={fitWidth} title="Fit page width">
              {zoomPercent}%
            </button>
            <button type="button" onClick={() => zoomBy(0.15)} title="Zoom in" aria-label="Zoom in">
              <ZoomIn size={16} />
            </button>
            <span className="zoom-divider" />
            <button type="button" onClick={fitWidth} title="Fit page width" aria-label="Fit page width">
              <Maximize size={15} />
            </button>
          </div>

          <div className="mobile-dock" role="toolbar" aria-label="Tools, pages, and zoom">
            <button
              type="button"
              className={`mobile-tools-btn ${panelOpen ? 'is-active' : ''}`}
              onClick={() => setPanelOpen((open) => !open)}
              aria-expanded={panelOpen}
              aria-label={panelOpen ? 'Hide tools' : 'Show tools'}
            >
              <Wrench size={15} />
              <span>{panelOpen ? 'Hide' : 'Tools'}</span>
            </button>
            <div className="mobile-dock-group">
              <button
                type="button"
                onClick={() => jumpToPosition(currentPosition - 1)}
                disabled={currentPosition <= 0}
                title="Previous page"
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="mobile-dock-page">
                {currentPosition + 1}/{pages.length}
              </span>
              <button
                type="button"
                onClick={() => jumpToPosition(currentPosition + 1)}
                disabled={currentPosition >= pages.length - 1}
                title="Next page"
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="mobile-dock-group">
              <button type="button" onClick={() => zoomBy(-0.15)} title="Zoom out" aria-label="Zoom out">
                <ZoomOut size={15} />
              </button>
              <button type="button" className="mobile-dock-zoom" onClick={fitWidth} title="Fit page width">
                {zoomPercent}%
              </button>
              <button type="button" onClick={() => zoomBy(0.15)} title="Zoom in" aria-label="Zoom in">
                <ZoomIn size={15} />
              </button>
            </div>
          </div>
        </main>
      </div>

      {toast && (
        <div key={toast.id} className={`toast ${toast.tone === 'error' ? 'toast-error' : ''}`} role="status">
          {toast.tone === 'error' ? <AlertTriangle size={16} /> : <Check size={16} />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message">
            <X size={14} />
          </button>
        </div>
      )}

      {paletteOpen && (
        <div className="palette-backdrop" onMouseDown={closePalette}>
          <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(event) => event.stopPropagation()}>
            <div className="palette-input">
              <Command size={17} />
              <input
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(event) => {
                  setPaletteQuery(event.target.value);
                  setPaletteIndex(0);
                }}
                onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setPaletteIndex((i) => Math.min(commands.length - 1, i + 1));
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setPaletteIndex((i) => Math.max(0, i - 1));
                  } else if (event.key === 'Enter') {
                    event.preventDefault();
                    runCommand(paletteIndex);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    closePalette();
                  }
                }}
                placeholder="Search tools and actions…"
                aria-label="Search commands"
              />
              <kbd>Esc</kbd>
            </div>
            <div className="palette-list">
              {commands.length === 0 && <p className="palette-empty">No command matches “{paletteQuery}”.</p>}
              {commands.map((command, index) => (
                <button
                  key={command.label}
                  type="button"
                  className={`palette-item ${index === paletteIndex ? 'is-active' : ''}`}
                  onMouseEnter={() => setPaletteIndex(index)}
                  onClick={() => runCommand(index)}
                >
                  {command.label === 'Download edited PDF' ? <Download size={15} /> : command.label.startsWith('Open ') ? <LayoutGrid size={15} /> : command.label === 'Search this PDF' ? <Search size={15} /> : command.label.includes('next page') ? <ArrowDown size={15} /> : command.label.includes('previous page') ? <ArrowUp size={15} /> : command.label === 'Add today’s date' ? <FileText size={15} /> : <Sparkles size={15} />}
                  <span>{command.label}</span>
                  <kbd>{command.hint}</kbd>
                </button>
              ))}
            </div>
            <div className="palette-foot">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> to move
              </span>
              <span>
                <kbd>↵</kbd> to run
              </span>
              <span>
                <kbd>Esc</kbd> to close
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
