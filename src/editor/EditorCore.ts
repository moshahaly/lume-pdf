import type { Annot, ChatMessage, DocState, InsertMode, ToolId } from '../types';
import {
  FilePenLine,
  Highlighter as HighlighterIcon,
  LayoutGrid,
  ListChecks as ListChecksIcon,
  Minimize2,
  PenLine as PenLineIcon,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck as ShieldCheckIcon,
  Sparkles as SparklesIcon,
  type LucideIcon,
} from 'lucide-react';

/* ------------------------------------------------------------- History */

export type HistoryAction =
  | { type: 'reset'; doc: DocState }
  | { type: 'commit'; doc: DocState }
  | { type: 'add'; annot: Annot }
  | { type: 'update'; id: string; patch: Partial<Annot>; history?: boolean }
  | { type: 'delete'; id: string }
  | { type: 'removeSilent'; id: string }
  | { type: 'checkpoint'; before: DocState }
  | { type: 'undo' }
  | { type: 'redo' };

export interface HistoryShape {
  past: DocState[];
  present: DocState;
  future: DocState[];
}

export function historyReducer(state: HistoryShape, action: HistoryAction): HistoryShape {
  switch (action.type) {
    case 'reset':
      return { past: [], present: action.doc, future: [] };
    case 'commit':
      return {
        past: [...state.past.slice(-39), state.present],
        present: action.doc,
        future: [],
      };
    case 'add':
      return {
        past: [...state.past.slice(-39), state.present],
        present: { ...state.present, annots: [...state.present.annots, action.annot] },
        future: [],
      };
    case 'update': {
      const present = {
        ...state.present,
        annots: state.present.annots.map((a) =>
          a.id === action.id ? ({ ...a, ...action.patch } as Annot) : a,
        ),
      };
      if (action.history) {
        return { past: [...state.past.slice(-39), state.present], present, future: [] };
      }
      return { ...state, present };
    }
    case 'delete':
      return {
        past: [...state.past.slice(-39), state.present],
        present: { ...state.present, annots: state.present.annots.filter((a) => a.id !== action.id) },
        future: [],
      };
    case 'removeSilent':
      // Drops an untouched placeholder without adding an undo step.
      return {
        ...state,
        present: { ...state.present, annots: state.present.annots.filter((a) => a.id !== action.id) },
      };
    case 'checkpoint':
      if (action.before === state.present) return state;
      return {
        past: [...state.past.slice(-39), action.before],
        present: state.present,
        future: [],
      };
    case 'undo': {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, 40),
      };
    }
    case 'redo': {
      if (!state.future.length) return state;
      const next = state.future[0];
      return {
        past: [...state.past.slice(-39), state.present],
        present: next,
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}

/* -------------------------------------------------------------- Helpers */

export const TOOL_LABELS: Record<ToolId, string> = {
  edit: 'Edit',
  annotate: 'Annotate',
  organize: 'Organize',
  convert: 'Convert',
  sign: 'Sign',
  forms: 'Forms',
  compress: 'Compress',
  protect: 'Protect',
  ask: 'Ask Lume',
  settings: 'Settings',
};

export const PALETTE_TOOL_NAMES: Record<ToolId, string> = {
  edit: 'Edit & add',
  annotate: 'Annotate',
  organize: 'Organize pages',
  convert: 'Convert & OCR',
  sign: 'Signatures',
  forms: 'Fillable fields',
  compress: 'Compress',
  protect: 'Protect & redact',
  ask: 'Ask Lume',
  settings: 'Settings',
};

export const TOOL_ORDER: ToolId[] = [
  'edit',
  'annotate',
  'organize',
  'convert',
  'sign',
  'forms',
  'compress',
  'protect',
  'ask',
  'settings',
];

export const INSERT_LABELS: Record<InsertMode, string> = {
  select: 'Select',
  text: 'Text',
  pdftext: 'Edit text',
  note: 'Sticky note',
  highlight: 'Highlight',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
  arrow: 'Arrow',
  draw: 'Pen',
  redact: 'Redaction',
  image: 'Place image',
  signature: 'Place signature',
};

export const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    text: 'Hi. I read this PDF on your device. Ask for a summary, key points, dates, or that one clause you need. Every answer cites its page.',
    citations: [],
  },
];

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}


/* Icons for the tool rail. */

export const TOOL_ICONS: Record<ToolId, LucideIcon> = {
  edit: FilePenLine,
  annotate: HighlighterIcon,
  organize: LayoutGrid,
  convert: RefreshCw,
  sign: PenLineIcon,
  forms: ListChecksIcon,
  compress: Minimize2,
  protect: ShieldCheckIcon,
  ask: SparklesIcon,
  settings: SettingsIcon,
};
