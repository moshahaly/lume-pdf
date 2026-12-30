export type ToolId =
  | 'edit'
  | 'annotate'
  | 'organize'
  | 'convert'
  | 'sign'
  | 'forms'
  | 'compress'
  | 'protect'
  | 'ask'
  | 'settings';

export type InsertMode =
  | 'select'
  | 'text'
  | 'pdftext'
  | 'note'
  | 'highlight'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'redact'
  | 'image'
  | 'signature';

export type Rotation = 0 | 90 | 180 | 270;
export type PageLayout = 'tabs' | 'scroll';
export type PanelDensity = 'comfortable' | 'compact';

export interface AppSettings {
  /** One page at a time with page tabs, or a continuous scrolling stack. */
  pageLayout: PageLayout;
  density: PanelDensity;
  reduceMotion: boolean;
}
export type FontKey = 'sans' | 'serif' | 'hand';

export interface PageMeta {
  id: string;
  /** Zero-based index in the working PDF. Duplicated pages may share an index. */
  index: number;
  baseWidth: number;
  baseHeight: number;
  rotation: Rotation;
}

interface AnnotBase {
  id: string;
  pageId: string;
}

export interface TextAnnot extends AnnotBase {
  type: 'text';
  x: number;
  y: number;
  w: number;
  text: string;
  fontSize: number;
  font: FontKey;
  color: string;
}

export interface NoteAnnot extends AnnotBase {
  type: 'note';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
}

export interface HighlightAnnot extends AnnotBase {
  type: 'highlight';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity: number;
}

export interface ShapeAnnot extends AnnotBase {
  type: 'shape';
  shape: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
  stroke: string;
  strokeWidth: number;
  fill: string | null;
  opacity: number;
}

export interface LineAnnot extends AnnotBase {
  type: 'line';
  shape: 'line' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  opacity: number;
}

export interface DrawAnnot extends AnnotBase {
  type: 'draw';
  points: [number, number][];
  color: string;
  width: number;
  opacity: number;
}

export interface ImageAnnot extends AnnotBase {
  type: 'image';
  kind: 'image' | 'signature';
  x: number;
  y: number;
  w: number;
  h: number;
  dataUrl: string;
  opacity: number;
  /** Clockwise rotation in degrees around the image centre. */
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
}

/** A line of text that already exists in the PDF, rewritten in place. */
export interface PdfTextAnnot extends AnnotBase {
  type: 'pdftext';
  /** Stable id of the source line in the loaded PDF. */
  sourceId: string;
  x: number;
  /** Canonical top-left y of the text box (kept for generic annot geometry). */
  y: number;
  /** Canonical top-left y of the original baseline. */
  baseline: number;
  w: number;
  h: number;
  fontSize: number;
  font: FontKey;
  color: string;
  background: string;
  ascent: number;
  descent: number;
  text: string;
  original: string;
}

/** A selectable text line extracted from a PDF page. */
export interface PdfTextSpan {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  baseline: number;
  fontSize: number;
  font: FontKey;
  ascent: number;
  descent: number;
}

export interface RedactAnnot extends AnnotBase {
  type: 'redact';
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Annot =
  | TextAnnot
  | PdfTextAnnot
  | NoteAnnot
  | HighlightAnnot
  | ShapeAnnot
  | LineAnnot
  | DrawAnnot
  | ImageAnnot
  | RedactAnnot;

export interface DocState {
  pages: PageMeta[];
  annots: Annot[];
}

export interface HistoryState {
  past: DocState[];
  present: DocState;
  future: DocState[];
}

export type FormFieldKind = 'text' | 'checkbox' | 'dropdown' | 'radio' | 'other';

export interface FormFieldInfo {
  name: string;
  kind: FormFieldKind;
  value: string | boolean;
  options: string[];
  pageIndex: number | null;
  rect: { x: number; y: number; width: number; height: number } | null;
}

export type FieldValues = Record<string, string | boolean>;
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: number[];
}

export interface SearchIndexPage {
  pageNumber: number;
  text: string;
}

export interface TextStyle {
  color: string;
  font: FontKey;
  fontSize: number;
}

export interface DrawStyle {
  color: string;
  width: number;
  opacity: number;
}
