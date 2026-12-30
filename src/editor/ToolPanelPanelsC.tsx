import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Info,
  ListChecks,
  LoaderCircle,
  Lock,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  downloadBytes,
  formatBytes,
  friendlyError,
} from '../lib/geometry';
import { rasterizePdf } from '../lib/pdfEngine';
import {
  ActiveBanner,
  PanelTabs,
} from './ToolPanelShared';
import type { ToolPanelProps } from './ToolPanelShared';

/* ------------------------------------------------------------ Forms panel */

export function FormsPanel(props: ToolPanelProps) {
  if (!props.formInfo.length) {
    return (
      <>
        <div className="empty-panel">
          <span className="empty-icon">
            <ListChecks size={24} />
          </span>
          <h3>No fillable fields here</h3>
          <p>
            This PDF does not contain interactive form fields. You can still add text or a signature
            anywhere on the page.
          </p>
          <button type="button" className="soft-btn" onClick={() => props.onSetInsertMode('text')}>
            <Type size={15} /> Add a text box
          </button>
        </div>
        <div className="tip-card">
          <Info size={15} />
          <p>
            <strong>Looking for a blank line?</strong> Use Edit → Text, click the line, and type.
            Press Esc and drag it into place.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="panel-intro">
        {props.formInfo.length} {props.formInfo.length === 1 ? 'field' : 'fields'} found. Fill them in
        here and Lume writes the values into the PDF when you download.
      </p>
      {!props.structureUnchanged && (
        <div className="warning-card">
          <Info size={15} />
          <p>
            Page order or rotation has changed. Form values are only written while the original page
            order and rotations are unchanged. Undo page changes to fill this form.
          </p>
        </div>
      )}
      <div className="form-fields">
        {props.formInfo.map((field) => {
          const raw = props.fieldValues[field.name];
          const value = typeof raw === 'undefined' ? field.value : raw;
          const currentPosition = field.pageIndex === null ? -1 : props.pages.findIndex((p) => p.index === field.pageIndex);
          return (
            <div className="form-field" key={field.name}>
              <div className="form-field-head">
                <label htmlFor={`ff-${field.name}`}>{field.name}</label>
                {currentPosition >= 0 && (
                  <button type="button" className="locate-btn" title="Go to field" onClick={() => props.onJumpToPosition(currentPosition)}>
                    <MapPin size={12} /> p. {currentPosition + 1}
                  </button>
                )}
              </div>
              {field.kind === 'text' && (
                <input
                  id={`ff-${field.name}`}
                  type="text"
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) => props.onFieldChange(field.name, event.target.value)}
                  placeholder="Type your answer"
                />
              )}
              {field.kind === 'checkbox' && (
                <button
                  id={`ff-${field.name}`}
                  type="button"
                  role="checkbox"
                  aria-checked={Boolean(value)}
                  className={`check-row ${value ? 'is-checked' : ''}`}
                  onClick={() => props.onFieldChange(field.name, !value)}
                >
                  <span>{value ? <Check size={13} strokeWidth={3} /> : null}</span>
                  {value ? 'Checked' : 'Click to check'}
                </button>
              )}
              {(field.kind === 'dropdown' || field.kind === 'radio') && (
                <select
                  id={`ff-${field.name}`}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) => props.onFieldChange(field.name, event.target.value)}
                >
                  <option value="">Choose an option…</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}
              {field.kind === 'other' && <span className="unsupported-field">This field type is not editable in Lume.</span>}
            </div>
          );
        })}
      </div>
      <div className="tip-card">
        <Info size={15} />
        <p>
          <strong>Keep fields interactive.</strong> Avoid reordering or rotating pages before you
          download if you want the filled form to stay editable for the next person.
        </p>
      </div>
    </>
  );
}

/* --------------------------------------------------------- Compress panel */

const COMPRESS_MODES = [
  { key: 'light', name: 'Light', detail: '1.5× • quality 82%', scale: 1.5, quality: 0.82, note: 'Best for contracts and slides you may print.' },
  { key: 'balanced', name: 'Balanced', detail: '1.2× • quality 68%', scale: 1.2, quality: 0.68, note: 'A smart default for email and sharing.' },
  { key: 'strong', name: 'Strong', detail: '0.9× • quality 50%', scale: 0.9, quality: 0.5, note: 'Smallest file for quick reading on screen.' },
] as const;

export function CompressPanel(props: ToolPanelProps) {
  const [mode, setMode] = useState<(typeof COMPRESS_MODES)[number]['key']>('balanced');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; before: number; after: number; mode: string } | null>(null);
  const selected = COMPRESS_MODES.find((m) => m.key === mode) ?? COMPRESS_MODES[1];

  async function compress() {
    setBusy(true);
    setResult(null);
    try {
      const source = await props.getSafeBytes();
      const before = source.byteLength;
      const out = await rasterizePdf(source, { scale: selected.scale, format: 'jpg', quality: selected.quality });
      setResult({ bytes: out, before, after: out.byteLength, mode: selected.name });
    } catch (error) {
      props.onToast(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  const saved = result ? Math.round((1 - result.after / result.before) * 100) : 0;
  const ratio = result ? Math.max(0.04, Math.min(1, result.after / result.before)) : 0;

  return (
    <>
      <p className="panel-intro">
        Shrink the file by flattening pages into tuned images. You will see the real before-and-after
        size before you keep it.
      </p>

      <div className="mode-list" role="radiogroup" aria-label="Compression level">
        {COMPRESS_MODES.map((option) => (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={mode === option.key}
            className={`mode-card ${mode === option.key ? 'is-active' : ''}`}
            onClick={() => {
              setMode(option.key);
              setResult(null);
            }}
          >
            <span className="mode-radio" />
            <span className="mode-text">
              <strong>{option.name}</strong>
              <em>{option.detail}</em>
              <span>{option.note}</span>
            </span>
          </button>
        ))}
      </div>

      <button type="button" className="btn btn-ink btn-block" disabled={busy} onClick={() => void compress()}>
        {busy ? <LoaderCircle size={16} className="spin" /> : <FileDown size={16} />}
        {busy ? 'Compressing pages…' : 'Compress PDF'}
      </button>

      {result && (
        <div className="result-card compress-result">
          <div className="compress-numbers">
            <div>
              <span>Before</span>
              <strong>{formatBytes(result.before)}</strong>
            </div>
            <ChevronRight size={18} />
            <div className="is-after">
              <span>After · {result.mode}</span>
              <strong>{formatBytes(result.after)}</strong>
            </div>
          </div>
          <div className="compress-bars" aria-hidden="true">
            <i style={{ width: '100%' }} />
            <i style={{ width: `${ratio * 100}%` }} />
          </div>
          <p className="result-line">
            {saved > 0
              ? `${saved}% smaller. Download it below.`
              : 'This PDF is already compact. The image-based copy is a little larger, so consider keeping your original.'}
          </p>
          <button
            type="button"
            className="btn btn-accent btn-block"
            onClick={() => {
              downloadBytes(result.bytes, `${props.fileNameBase}-compressed.pdf`);
              props.onToast('Compressed PDF downloaded.');
            }}
          >
            <Download size={15} /> Download compressed PDF
          </button>
        </div>
      )}

      <div className="tip-card">
        <Info size={15} />
        <p>
          <strong>Trade-off:</strong> compressed pages become images. Text is no longer selectable and
          form fields become flat. Keep your original if you need to search or edit later.
        </p>
      </div>
    </>
  );
}

/* ---------------------------------------------------------- Protect panel */

export function ProtectPanel(props: ToolPanelProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const active = Boolean(props.pdfPassword);
  const [tab, setTab] = useState<'password' | 'redact'>('password');

  function applyPassword() {
    if (password.length < 4) {
      setError('Use at least 4 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setError('');
    props.onApplyPassword(password);
    setPassword('');
    setConfirm('');
    props.onToast('Password lock is on. The next download will be encrypted with AES-256.');
  }

  return (
    <>
      <p className="panel-intro">
        Lock the file with a real password, or permanently remove sensitive content before sharing.
      </p>
      <PanelTabs
        tabs={[
          { id: 'password', label: 'Password' },
          { id: 'redact', label: 'Redact' },
        ]}
        value={tab}
        onChange={setTab}
        label="Protect sections"
      />

      {tab === 'password' && (
      <div className="panel-section">
        <h3>Password lock</h3>
        <p className="section-hint">
          AES-256 encryption. The PDF asks for this password when anyone opens it. Keep it somewhere
          safe — Lume cannot recover it.
        </p>

        {active ? (
          <div className="lock-active">
            <span className="lock-active-icon">
              <Lock size={17} />
            </span>
            <div>
              <strong>Password lock is on</strong>
              <span>Your next Download will be encrypted. Editing still works normally.</span>
            </div>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                props.onApplyPassword('');
                props.onToast('Password lock removed.');
              }}
            >
              Remove
            </button>
          </div>
        ) : (
          <>
            <label className="text-field">
              <span className="field-label">Password</span>
              <div className="password-wrap">
                <input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 4 characters"
                  autoComplete="new-password"
                />
                <button type="button" className="icon-inside" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>
            <label className="text-field">
              <span className="field-label">Confirm password</span>
              <input
                type={show ? 'text' : 'password'}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Type it again"
                autoComplete="new-password"
              />
            </label>
            {error && <p className="field-error">{error}</p>}
            <button type="button" className="btn btn-ink btn-block" onClick={applyPassword}>
              <Lock size={15} /> Use this password on download
            </button>
          </>
        )}
      </div>
      )}

      {tab === 'redact' && (
      <div className="panel-section">
        <h3>Redaction</h3>
        <p className="section-hint">
          Draw black boxes over private text or images. On download, Lume flattens the document and
          burns the boxes into the pixels, so the covered content is removed from the exported file.
        </p>
        {props.insertMode === 'redact' && (
          <ActiveBanner>
            Drag boxes over anything private. <kbd>Esc</kbd> to stop
          </ActiveBanner>
        )}
        <button
          type="button"
          className={`redact-btn ${props.insertMode === 'redact' ? 'is-active' : ''}`}
          onClick={() => props.onSetInsertMode(props.insertMode === 'redact' ? 'select' : 'redact')}
        >
          <span className="redact-btn-icon">
            <ShieldCheck size={18} />
          </span>
          <span>
            <strong>{props.insertMode === 'redact' ? 'Redaction tool active' : 'Start redacting'}</strong>
            <em>{props.insertMode === 'redact' ? 'Drag on the page. Press Esc or click here to stop.' : 'Drag a box over anything private.'}</em>
          </span>
        </button>
        {props.redactionCount > 0 && (
          <div className="redact-queued">
            <span>
              <strong>{props.redactionCount}</strong> {props.redactionCount === 1 ? 'box' : 'boxes'} queued for permanent removal.
            </span>
            <button type="button" className="mini-btn" onClick={props.onClearRedactions}>
              Clear all
            </button>
          </div>
        )}
      </div>
      )}

      <div className="tip-card">
        <ShieldCheck size={15} />
        <p>
          <strong>What happens on download:</strong> pages with document edits are flattened to
          images, black boxes are burned in, and then AES-256 encryption is applied if a password is
          set. Text stops being selectable in redacted documents.
        </p>
      </div>
    </>
  );
}

/* -------------------------------------------------------------- Ask panel */

const ASK_SUGGESTIONS = ['Summarize this PDF', 'Key points', 'Important dates', 'Find amounts', 'How many pages?'];

export function AskPanel(props: ToolPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [props.chatMessages, props.askBusy]);

  function submit(text?: string) {
    const clean = (text ?? input).trim();
    if (!clean || props.askBusy) return;
    props.onAsk(clean);
    if (typeof text === 'undefined') setInput('');
  }

  return (
    <div className="ask-panel">
      <div className="ask-chat">
        {props.chatMessages.map((message) => (
          <div key={message.id} className={`chat-row chat-${message.role}`}>
            {message.role === 'assistant' && (
              <span className="chat-avatar">
                <Sparkles size={14} />
              </span>
            )}
            <div className="chat-bubble">
              <p>{message.text}</p>
              {message.citations && message.citations.length > 0 && (
                <div className="chat-cites">
                  {message.citations.map((pageNumber) => (
                    <button key={pageNumber} type="button" onClick={() => props.onJumpToPosition(pageNumber - 1)}>
                      View p. {pageNumber} <ChevronRight size={11} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {props.askBusy && (
          <div className="chat-row chat-assistant">
            <span className="chat-avatar">
              <Sparkles size={14} />
            </span>
            <div className="chat-bubble chat-typing">
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {props.chatMessages.length <= 1 && (
        <div className="ask-suggestions">
          {ASK_SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => submit(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <form
        className="ask-input-row"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask something about this PDF…"
          aria-label="Ask a question about this PDF"
          disabled={props.askBusy}
        />
        <button type="submit" aria-label="Send question" disabled={props.askBusy || !input.trim()}>
          {props.askBusy ? <LoaderCircle size={16} className="spin" /> : <Send size={15} />}
        </button>
      </form>

      <div className="ask-foot">
        <span>
          <Sparkles size={12} /> Answers use only this PDF’s text, on your device.
        </span>
        <button type="button" onClick={props.onClearChat}>
          Clear chat
        </button>
      </div>
      {props.chatMessages.length > 1 && (
        <p className="ask-disclaimer">The assistant can miss context. Check the cited page before relying on an answer.</p>
      )}
    </div>
  );
}
