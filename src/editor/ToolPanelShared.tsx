import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Check, Minus } from 'lucide-react';
import type {
  Annot,
  AppSettings,
  ChatMessage,
  DrawStyle,
  FieldValues,
  ImageAnnot,
  FormFieldInfo,
  InsertMode,
  PageMeta,
  TextStyle,
  ToolId,
} from '../types';
import type { PendingSignature, ShapeStyle } from './PageView';
export interface ToolPanelProps {
  activeTool: ToolId;
  selectedAnnot: Annot | null;
  onSwitchTool: (tool: ToolId) => void;
  onReplaceImage: (file: File) => void;
  onUpdateSelectedImage: (patch: Partial<ImageAnnot>, history?: boolean) => void;
  onClose: () => void;
  insertMode: InsertMode;
  onSetInsertMode: (mode: InsertMode) => void;
  textStyle: TextStyle;
  onTextStyle: (style: TextStyle) => void;
  highlightColor: string;
  onHighlightColor: (color: string) => void;
  highlightOpacity: number;
  onHighlightOpacity: (value: number) => void;
  drawStyle: DrawStyle;
  onDrawStyle: (style: DrawStyle) => void;
  shapeStyle: ShapeStyle;
  onShapeStyle: (style: ShapeStyle) => void;
  pendingImage: PendingSignature | null;
  onPickImage: (file: File) => void;
  onClearPendingImage: () => void;
  signature: PendingSignature | null;
  onSetSignature: (signature: PendingSignature | null) => void;
  onAddDate: () => void;
  pdfDoc: PDFDocumentProxy | null;
  pages: PageMeta[];
  annotCounts: Record<string, number>;
  currentPosition: number;
  onJumpToPosition: (position: number) => void;
  onRotatePage: (id: string, delta: number) => void;
  onDeletePage: (id: string) => void;
  onDuplicatePage: (id: string) => void;
  onMovePage: (id: string, direction: -1 | 1) => void;
  onReorderPage: (fromId: string, toId: string) => void;
  onAddPdfs: (files: File[]) => Promise<void>;
  onAddImages: (files: File[]) => Promise<void>;
  onExtractPages: (positions: number[]) => Promise<void>;
  busy: boolean;
  getSafeBytes: () => Promise<Uint8Array>;
  fileNameBase: string;
  pdfPassword: string;
  onApplyPassword: (password: string) => void;
  redactionCount: number;
  onClearRedactions: () => void;
  formInfo: FormFieldInfo[];
  fieldValues: FieldValues;
  onFieldChange: (name: string, value: string | boolean) => void;
  structureUnchanged: boolean;
  chatMessages: ChatMessage[];
  askBusy: boolean;
  onAsk: (question: string) => void;
  onClearChat: () => void;
  onOcrComplete: (position: number, text: string) => void;
  onToast: (message: string) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
}

export const PANEL_HEADS: Record<ToolId, { eyebrow: string; title: string }> = {
  edit: { eyebrow: 'Create', title: 'Edit & add' },
  annotate: { eyebrow: 'Review', title: 'Mark it up' },
  organize: { eyebrow: 'Pages', title: 'Organize' },
  convert: { eyebrow: 'Export', title: 'Convert & OCR' },
  sign: { eyebrow: 'Sign', title: 'Signatures' },
  forms: { eyebrow: 'Forms', title: 'Fillable fields' },
  compress: { eyebrow: 'File size', title: 'Compress' },
  protect: { eyebrow: 'Security', title: 'Protect & redact' },
  ask: { eyebrow: 'Assistant', title: 'Ask Lume' },
  settings: { eyebrow: 'Preferences', title: 'Settings' },
};

export const TEXT_COLORS = ['#17191d', '#1d4ed8', '#e75024', '#1e6b57', '#7c3aed'];
export const HIGHLIGHT_COLORS = ['#ffd45c', '#b8ef6a', '#ff9ec4', '#86d7ff', '#ffb27a'];
export const PEN_COLORS = ['#e75024', '#17191d', '#1d4ed8', '#1e6b57', '#c026d3'];
export const SHAPE_STROKES = ['#17191d', '#e75024', '#1d4ed8', '#1e6b57', '#8a867e'];
export const SHAPE_FILLS: Array<string | null> = [null, '#17191d', '#ff6a3d', '#f4b740', '#dbe8ff'];
export const SIGNATURE_INKS = ['#172a4f', '#111317', '#1e4d3d'];

/* ---------------------------------------------------------------- Helpers */

export function ToolTile({
  icon,
  label,
  active,
  onClick,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
  hint?: string;
}) {
  return (
    <button
      type="button"
      className={`tool-tile ${active ? 'is-active' : ''}`}
      onClick={onClick}
      title={hint ?? label}
    >
      <span className="tool-tile-icon">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

export function SwatchRow({
  colors,
  value,
  onChange,
  allowClear,
}: {
  colors: Array<string | null>;
  value: string | null;
  onChange: (color: string | null) => void;
  allowClear?: boolean;
}) {
  return (
    <div className="swatch-row">
      {colors.map((color, index) => {
        const key = color ?? 'none';
        const active = value === color;
        return (
          <button
            key={`${key}-${index}`}
            type="button"
            className={`swatch ${active ? 'is-active' : ''} ${color ? '' : 'swatch-none'}`}
            style={color ? { background: color } : undefined}
            aria-label={color ? `Color ${color}` : 'No fill'}
            title={color ?? 'No fill'}
            onClick={() => onChange(color)}
          >
            {allowClear && !color && <Minus size={13} />}
            {active && color && <Check size={12} strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <label className="range-field">
      <span className="field-label">
        {label}
        <em>
          {value}
          {suffix ?? ''}
        </em>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function ActiveBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="active-banner">
      <span className="active-banner-dot" />
      <span>{children}</span>
    </div>
  );
}


export function PanelTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div className="panel-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          className={`panel-tab ${value === tab.id ? 'is-active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
