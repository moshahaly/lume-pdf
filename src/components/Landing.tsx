import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CloudOff,
  FilePenLine,
  Highlighter,
  House,
  Info,
  LayoutGrid,
  ListChecks,
  LockKeyhole,
  Minimize2,
  Play,
  ScanText,
  ShieldCheck,
  Signature,
  Sparkles,
  Upload,
  Wand2,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { Logo } from './Logo';

interface LandingProps {
  onOpen: (files: File[]) => void;
  onSample: () => void;
}

type TabId = 'home' | 'tools' | 'privacy' | 'about';

const TABS: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'tools', label: 'Tools', icon: LayoutGrid },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'about', label: 'About', icon: Info },
];

const TOOLS = [
  {
    name: 'Edit & add',
    icon: FilePenLine,
    tone: 'orange',
    text: 'Rewrite lines already in the PDF, or add new text, shapes, and images.',
  },
  {
    name: 'Annotate',
    icon: Highlighter,
    tone: 'yellow',
    text: 'Highlight passages, add sticky notes, and draw on the page.',
  },
  {
    name: 'Organize',
    icon: LayoutGrid,
    tone: 'blue',
    text: 'Reorder, rotate, duplicate, delete, merge, or extract pages.',
  },
  {
    name: 'Convert & OCR',
    icon: ScanText,
    tone: 'green',
    text: 'Export PNG, JPG, or TXT. Read scans and save a searchable PDF.',
  },
  {
    name: 'Sign',
    icon: Signature,
    tone: 'purple',
    text: 'Draw, type, or upload a signature. Place it and download.',
  },
  {
    name: 'Fill forms',
    icon: ListChecks,
    tone: 'teal',
    text: 'Fill text fields, checkboxes, dropdowns, and radio groups.',
  },
  {
    name: 'Compress',
    icon: Minimize2,
    tone: 'lime',
    text: 'Pick a level and see the real before-and-after file size.',
  },
  {
    name: 'Protect & redact',
    icon: ShieldCheck,
    tone: 'red',
    text: 'Add an AES-256 password or burn black boxes over private content.',
  },
  {
    name: 'Ask Lume',
    icon: Sparkles,
    tone: 'orange',
    text: 'Get a summary, key points, or answers with page citations.',
  },
];

const QUICK_TOOLS = [
  { label: 'Edit text', icon: FilePenLine, action: 'Rewrite a line in place' },
  { label: 'Sign', icon: Signature, action: 'Draw or type a signature' },
  { label: 'Protect', icon: LockKeyhole, action: 'Lock or redact a file' },
  { label: 'Ask', icon: Sparkles, action: 'Question your PDF' },
];

const FAQS = [
  {
    q: 'Is Lume PDF really free?',
    a: 'Yes. Every tool is open with no account, no trial countdown, no watermarks, and no Pro tier. There is nothing to upgrade to.',
  },
  {
    q: 'Do my files get uploaded?',
    a: 'No. Your PDF is read and changed inside your browser. Pages, annotations, OCR, and the document assistant all run on your device. There is no file server in the middle.',
  },
  {
    q: 'Can I edit the original text inside a PDF?',
    a: 'Yes, line by line. Pick Edit text, click a line that already exists in the PDF, and type the replacement. Lume covers the old line with its sampled background colour and writes the new words on the same baseline. You can also add new text boxes, images, shapes, highlights, notes, drawings, signatures, and redactions. Paragraphs do not reflow: a longer replacement stays in its own box, and the original line remains underneath as covered text. Delete the edit to restore it.',
  },
  {
    q: 'How does the assistant work without a server?',
    a: 'The assistant reads the text already in your PDF and answers with extractive summaries and keyword search. It is not a generative chatbot and it does not invent facts. Every answer points to the page it came from. If a PDF is a scan, run OCR first.',
  },
  {
    q: 'What happens when I compress or redact?',
    a: 'Both actions flatten pages into images. Compression makes the file smaller and removes selectable text. Redaction paints permanent black boxes over the rendered pixels, so the hidden content is no longer in the exported file. Keep that in mind for documents you plan to search or edit later.',
  },
  {
    q: 'Which formats can I import and export?',
    a: 'Open PDFs, merge more PDFs, and turn PNG or JPG images into PDF pages. Download a PDF, PNGs, JPGs, plain text, OCR text, or a searchable OCR PDF. Word, Excel, and PowerPoint files are not supported.',
  },
];

function fileIsPdf(file: File) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export default function Landing({ onOpen, onSample }: LandingProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<TabId>('home');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [tab]);

  function goTo(next: TabId) {
    setTab(next);
    if (next !== 'home') setError('');
  }

  function openPicker(multiple: boolean) {
    const input = inputRef.current;
    if (!input) return;
    input.multiple = multiple;
    input.value = '';
    input.click();
  }

  function acceptFiles(list: FileList | File[]) {
    const all = Array.from(list);
    const pdfs = all.filter(fileIsPdf);
    if (!pdfs.length) {
      setError('Lume opens PDF files. Pick a .pdf file to continue.');
      return;
    }
    setError('');
    onOpen(pdfs);
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files?.length) acceptFiles(event.target.files);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files?.length) acceptFiles(event.dataTransfer.files);
  }

  return (
    <div className={`landing app-shell ${dragging ? 'is-dragging' : ''}`}>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="visually-hidden"
        onChange={handleInput}
      />

      <header className="app-bar">
        <button type="button" className="app-brand" onClick={() => goTo('home')} aria-label="Lume PDF home">
          <Logo />
        </button>
        <button type="button" className="app-bar-btn" onClick={() => openPicker(false)}>
          <Upload size={16} strokeWidth={2.4} />
          <span>Open PDF</span>
        </button>
      </header>

      <main className="app-main">
        {tab === 'home' && (
          <section className="app-screen home-screen" aria-label="Home">
            <div
              className={`home-hero ${dragging ? 'is-dragging' : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <div className="home-glow" aria-hidden="true" />
              <span className="app-kicker">
                <span className="app-dot" /> On-device PDF studio
              </span>
              <h1>
                Every PDF tool.
                <br />
                <em>None of the invoice.</em>
              </h1>
              <p className="home-lede">
                Edit, annotate, sign, redact, compress, convert, and ask questions. All in your
                browser. No sign-up. No uploads. No Pro tier waiting behind a padlock.
              </p>
              <div className="home-actions">
                <button type="button" className="app-btn app-btn-primary" onClick={() => openPicker(false)}>
                  Open a PDF
                  <ArrowRight size={18} strokeWidth={2.4} />
                </button>
                <button type="button" className="app-btn app-btn-tonal" onClick={onSample}>
                  <span className="play-badge">
                    <Play size={12} fill="currentColor" />
                  </span>
                  Try the sample
                </button>
              </div>
              <div className="drop-hint">
                <Upload size={15} /> Drop a PDF here. It never leaves this device.
              </div>
              {error && (
                <p className="landing-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="home-chips" aria-label="Lume promises">
              <span>
                <Check size={14} strokeWidth={2.6} /> Free forever
              </span>
              <span>
                <Check size={14} strokeWidth={2.6} /> No account
              </span>
              <span>
                <Check size={14} strokeWidth={2.6} /> No watermark
              </span>
            </div>

            <div className="stat-row">
              <div className="stat-card">
                <strong>10</strong>
                <span>toolkits in one app</span>
              </div>
              <div className="stat-card">
                <strong>$0</strong>
                <span>forever. Not a trial.</span>
              </div>
              <div className="stat-card">
                <strong>0</strong>
                <span>files sent to a server</span>
              </div>
            </div>

            <div className="section-row">
              <div>
                <span className="app-kicker">Quick start</span>
                <h2>Pick up where you left off</h2>
              </div>
              <button type="button" className="text-btn" onClick={() => goTo('tools')}>
                All tools <ArrowRight size={15} />
              </button>
            </div>

            <div className="quick-grid">
              {QUICK_TOOLS.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.label} type="button" className="quick-tile" onClick={() => goTo('tools')}>
                    <span className="quick-icon">
                      <Icon size={21} />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      <em>{item.action}</em>
                    </span>
                    <ArrowRight size={16} className="quick-arrow" />
                  </button>
                );
              })}
            </div>

            <div className="steps-card">
              <div className="step-item">
                <span>01</span>
                <strong>Drop in a PDF</strong>
                <p>Use the button or drag a file onto the card. Nothing uploads.</p>
              </div>
              <div className="step-item">
                <span>02</span>
                <strong>Do the work</strong>
                <p>Pick a tab, edit on the page, and undo freely.</p>
              </div>
              <div className="step-item">
                <span>03</span>
                <strong>Download it</strong>
                <p>Save the PDF or export images and text. No watermark.</p>
              </div>
            </div>
          </section>
        )}

        {tab === 'tools' && (
          <section className="app-screen" aria-label="Tools">
            <div className="screen-head">
              <span className="app-kicker">The whole toolkit</span>
              <h2>
                Every tool. <em>Zero paywall.</em>
              </h2>
              <p>
                These are the features usually split across paid plans. Here they sit in one app,
                open to everyone, with nothing metered.
              </p>
            </div>

            <div className="tool-list">
              {TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <article key={tool.name} className="tool-card">
                    <span className={`tool-icon tone-${tool.tone}`}>
                      <Icon size={21} />
                    </span>
                    <div>
                      <h3>{tool.name}</h3>
                      <p>{tool.text}</p>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="cta-card">
              <div>
                <h3>Ready to try it?</h3>
                <p>Open a file from this device, or start with the three-page sample.</p>
              </div>
              <div className="cta-actions">
                <button type="button" className="app-btn app-btn-primary" onClick={() => openPicker(false)}>
                  Open a PDF <ArrowRight size={17} />
                </button>
                <button type="button" className="app-btn app-btn-tonal" onClick={onSample}>
                  <Play size={13} fill="currentColor" /> Sample
                </button>
              </div>
            </div>
          </section>
        )}

        {tab === 'privacy' && (
          <section className="app-screen" aria-label="Privacy">
            <div className="screen-head">
              <span className="app-kicker">Private by design</span>
              <h2>
                Your file stays <em>with you.</em>
              </h2>
              <p>
                Most free PDF tools are not really free. You pay with an account, a watermark, or a
                copy of your document on someone else’s server. Lume is different by design.
              </p>
            </div>

            <div className="privacy-card">
              <div className="privacy-flow">
                <div className="flow-chip">
                  <Upload size={16} />
                  <span>Your file</span>
                </div>
                <ArrowRight size={16} className="flow-arrow" />
                <div className="flow-chip is-primary">
                  <FilePenLine size={16} />
                  <span>Your browser</span>
                </div>
                <ArrowRight size={16} className="flow-arrow" />
                <div className="flow-chip is-muted">
                  <CloudOff size={16} />
                  <span>No server</span>
                </div>
              </div>
              <p className="privacy-note">
                Close the tab and the working session is gone. Only the file you download remains.
              </p>
            </div>

            <div className="point-list">
              <div className="point-row">
                <span className="point-icon">
                  <CloudOff size={20} />
                </span>
                <div>
                  <strong>No uploads</strong>
                  <p>Your file is opened, edited, and saved on this device.</p>
                </div>
              </div>
              <div className="point-row">
                <span className="point-icon">
                  <Wand2 size={20} />
                </span>
                <div>
                  <strong>No account, ever</strong>
                  <p>There is no login wall, no email capture, and no usage history.</p>
                </div>
              </div>
              <div className="point-row">
                <span className="point-icon">
                  <InfinityIcon size={20} />
                </span>
                <div>
                  <strong>No metering</strong>
                  <p>No daily task count. No document size upsell. No “Pro” button.</p>
                </div>
              </div>
              <div className="point-row">
                <span className="point-icon">
                  <LockKeyhole size={20} />
                </span>
                <div>
                  <strong>Safe to close</strong>
                  <p>Nothing is stored on a server. Your original file is never changed.</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'about' && (
          <section className="app-screen" aria-label="About">
            <div className="screen-head">
              <span className="app-kicker">About</span>
              <h2>
                A free PDF studio that <em>respects your files.</em>
              </h2>
              <p>
                Lume PDF is an independent, browser-based PDF studio. Every feature in this app is
                available without a plan, trial, watermark, or page limit.
              </p>
            </div>

            <div className="about-card">
              <div className="about-brand">
                <Logo />
                <span className="about-version">Version 1.0</span>
              </div>
              <p>
                Edit, annotate, organize, sign, fill forms, compress, lock, redact, convert, OCR, and
                ask questions about a PDF. All on your own device. No uploads, no account, no server,
                no subscription.
              </p>
              <div className="about-facts">
                <div>
                  <span>Price</span>
                  <strong>Free forever</strong>
                </div>
                <div>
                  <span>Runs on</span>
                  <strong>Your device</strong>
                </div>
                <div>
                  <span>Account</span>
                  <strong>Not needed</strong>
                </div>
                <div>
                  <span>License</span>
                  <strong>MIT</strong>
                </div>
              </div>
            </div>

            <h3 className="subhead">Common questions</h3>
            <div className="faq-list">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>
                    <span>{item.q}</span>
                    <ChevronDown size={18} />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>

            <div className="about-links">
              <a
                className="app-btn app-btn-tonal"
                href="https://github.com/moshahaly/lume-pdf"
                target="_blank"
                rel="noreferrer"
              >
                View source on GitHub <ArrowUpRight size={16} />
              </a>
            </div>
            <p className="about-foot">
              Lume PDF is not affiliated with Adobe or PDFgear. Built for people who would rather not
              rent their tools.
            </p>
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="App sections">
        <div className="bottom-nav-inner" role="tablist" aria-label="Lume PDF sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`bottom-tab ${active ? 'is-active' : ''}`}
                onClick={() => goTo(item.id)}
              >
                <span className="bottom-pill">
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
