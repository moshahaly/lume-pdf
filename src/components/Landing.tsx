import { useRef, useState } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CloudOff,
  FileCheck2,
  FilePenLine,
  Highlighter,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  LayoutGrid,
  LockKeyhole,
  Merge,
  Minimize2,
  Play,
  ScanText,
  ShieldCheck,
  Signature,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { Logo } from './Logo';

interface LandingProps {
  onOpen: (files: File[]) => void;
  onSample: () => void;
}

const TOOL_PILLS = [
  'Edit text',
  'Add images',
  'Highlight',
  'Sticky notes',
  'Draw & sign',
  'Merge & split',
  'Rotate & delete pages',
  'Compress',
  'OCR scans',
  'Export PNG / JPG / TXT',
  'Redact',
  'Password lock',
  'Fill forms',
  'Ask this PDF',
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
    q: 'How does the AI assistant work without a server?',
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
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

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
    <div className="landing">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="visually-hidden"
        onChange={handleInput}
      />

      <header className="landing-nav">
        <a className="nav-brand" href="#top" aria-label="Lume PDF home">
          <Logo />
        </a>
        <nav className="nav-links" aria-label="Primary">
          <a href="#toolkit">Toolkit</a>
          <a href="#privacy">Privacy</a>
          <a href="#faq">FAQ</a>
        </nav>
        <button className="btn btn-ink btn-small" type="button" onClick={() => openPicker(false)}>
          Open a PDF
          <ArrowUpRight size={15} strokeWidth={2.2} />
        </button>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              The PDF studio that asks for nothing
            </div>
            <h1>
              Every PDF tool.
              <br />
              <em>None of the invoice.</em>
            </h1>
            <p className="hero-lede">
              Edit, annotate, sign, redact, compress, convert, and ask questions. All in your
              browser. No sign-up. No uploads. No Pro tier waiting behind a padlock.
            </p>
            <div className="hero-actions">
              <button className="btn btn-accent btn-large" type="button" onClick={() => openPicker(false)}>
                Open a PDF
                <ArrowRight size={18} strokeWidth={2.2} />
              </button>
              <button className="btn btn-ghost btn-large" type="button" onClick={onSample}>
                <span className="play-badge">
                  <Play size={12} fill="currentColor" />
                </span>
                Try the sample
              </button>
            </div>
            <div className="hero-trust" aria-label="Lume promises">
              <span>
                <Check size={14} strokeWidth={2.5} /> Free forever
              </span>
              <span>
                <Check size={14} strokeWidth={2.5} /> No account
              </span>
              <span>
                <Check size={14} strokeWidth={2.5} /> No watermark
              </span>
            </div>
            {error && (
              <p className="landing-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div
            className={`hero-art ${dragging ? 'is-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <div className="hero-glow" aria-hidden="true" />
            <div className="editor-mock" aria-hidden="true">
              <div className="mock-top">
                <div className="mock-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="mock-file">
                  <FileCheck2 size={13} /> Atlas-Statement-of-Work.pdf
                  <span className="mock-edited">Edited</span>
                </div>
                <div className="mock-download">
                  Download <ArrowRight size={12} />
                </div>
              </div>
              <div className="mock-body">
                <div className="mock-rail">
                  <div className="mock-rail-item is-active">
                    <FilePenLine size={15} />
                    <span>Edit</span>
                  </div>
                  <div className="mock-rail-item">
                    <Highlighter size={15} />
                    <span>Mark</span>
                  </div>
                  <div className="mock-rail-item">
                    <Signature size={15} />
                    <span>Sign</span>
                  </div>
                  <div className="mock-rail-item">
                    <ShieldCheck size={15} />
                    <span>Secure</span>
                  </div>
                  <div className="mock-rail-item">
                    <Sparkles size={15} />
                    <span>Ask</span>
                  </div>
                </div>
                <div className="mock-canvas">
                  <div className="mock-sheet">
                    <div className="mock-kicker">AGREEMENT / ATLAS-2027</div>
                    <div className="mock-title">Project Atlas</div>
                    <div className="mock-subtitle">Statement of Work</div>
                    <div className="mock-rule" />
                    <div className="mock-line w-92" />
                    <div className="mock-line w-100" />
                    <div className="mock-line w-76" />
                    <div className="mock-highlight">
                      <span>Payment terms: Net 30 from the invoice date.</span>
                    </div>
                    <div className="mock-line w-86" />
                    <div className="mock-line w-60" />
                    <div className="mock-table">
                      <div className="mock-row mock-row-head">
                        <span>Milestone</span>
                        <span>Due</span>
                        <span>Amount</span>
                      </div>
                      <div className="mock-row">
                        <span>Kickoff and discovery</span>
                        <span>10 Feb 2027</span>
                        <span>$1,850</span>
                      </div>
                      <div className="mock-row">
                        <span>First complete draft</span>
                        <span>24 Mar 2027</span>
                        <span>$2,000</span>
                      </div>
                      <div className="mock-row">
                        <span>Final handover</span>
                        <span>30 Apr 2027</span>
                        <span>$1,000</span>
                      </div>
                    </div>
                    <div className="mock-signature">Alex Morgan</div>
                    <div className="mock-signature-line">Signed with Lume</div>
                  </div>
                  <div className="mock-selection">
                    <span className="mock-selection-tag">Text box</span>
                  </div>
                </div>
              </div>
              <div className="mock-chat">
                <div className="mock-chat-icon">
                  <Sparkles size={14} />
                </div>
                <div>
                  <div className="mock-chat-q">What is the total project fee?</div>
                  <div className="mock-chat-a">
                    The total project fee is <strong>$4,850.00</strong>.
                    <span>p. 2</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="hero-art-caption">
              <span className="pulse-dot" /> A real tabbed workspace. Your files never leave this browser.
            </div>
          </div>
        </section>

        <section className="stat-strip" aria-label="Lume PDF at a glance">
          <div className="stat">
            <strong>10</strong>
            <span>toolkits in one studio</span>
          </div>
          <div className="stat">
            <strong>$0</strong>
            <span>forever. Not a trial.</span>
          </div>
          <div className="stat">
            <strong>0</strong>
            <span>files uploaded to a server</span>
          </div>
          <div className="stat">
            <strong>100%</strong>
            <span>of the work happens on your device</span>
          </div>
        </section>

        <section className="toolkit" id="toolkit">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow-ink">
                <span className="eyebrow-dot" />
                The whole toolkit
              </div>
              <h2>
                The features usually behind
                <br />
                a paywall. <em>Open to everyone.</em>
              </h2>
            </div>
            <p>
              One clean, tabbed workspace for the PDF jobs that fill up a workday. Nothing is
              locked. Nothing is metered. Nothing asks you to create an account first.
            </p>
          </div>

          <div className="bento">
            <article className="bento-card bento-edit">
              <div className="bento-copy">
                <span className="bento-tag">
                  <FilePenLine size={14} /> Edit
                </span>
                <h3>Make the page yours.</h3>
                <p>
                  Rewrite lines that already exist in the PDF, or add polished new text, images,
                  shapes, and drawings. Drag anything into place.
                </p>
                <ul className="tick-list">
                  <li>Click original text lines to rewrite them in place</li>
                  <li>Resize, rotate, flip, fade, or replace placed images</li>
                  <li>Text boxes with three embedded typefaces, shapes, and ink</li>
                </ul>
              </div>
              <div className="bento-visual edit-visual">
                <div className="edit-sheet">
                  <div className="edit-sheet-kicker">STATEMENT OF WORK</div>
                  <div className="edit-sheet-title">Project Atlas</div>
                  <div className="edit-sheet-line" />
                  <div className="edit-sheet-line short" />
                  <div className="edit-selected">
                    <span className="edit-handle tl" />
                    <span className="edit-handle tr" />
                    <span className="edit-handle bl" />
                    <span className="edit-handle br" />
                    Total fee: <strong>$4,850.00</strong>
                  </div>
                  <div className="edit-handle-pill">
                    <span>Manrope</span>
                    <span>14</span>
                  </div>
                </div>
              </div>
            </article>

            <article className="bento-card bento-sign">
              <span className="bento-tag">
                <Signature size={14} /> Sign
              </span>
              <h3>Signed before your coffee cools.</h3>
              <p>Draw it, type it, or upload it. Place it once, then download the signed PDF.</p>
              <div className="signature-card">
                <svg viewBox="0 0 220 74" aria-hidden="true">
                  <path
                    d="M14 52c19-31 28-40 34-32 7 10-12 33-2 37 10 5 26-33 36-33 8 0 3 26 13 26 11 0 19-28 31-28 10 0 2 24 14 24 13 0 24-22 40-20 12 2 23 8 34-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                <div>
                  <strong>Alex Morgan</strong>
                  <span>Signed on 30 Dec 2026</span>
                </div>
              </div>
            </article>

            <article className="bento-card bento-redact">
              <span className="bento-tag">
                <ShieldCheck size={14} /> Redact
              </span>
              <h3>Gone means gone.</h3>
              <p>
                Draw a box over anything private. Lume flattens the page and burns the box in, so
                the hidden content is not left behind in the file.
              </p>
              <div className="redact-doc" aria-hidden="true">
                <div className="redact-line w-70" />
                <div className="redact-line w-92" />
                <div className="redact-line w-84">
                  Account <span className="redact-block">1834 5520</span> held by{' '}
                  <span className="redact-block short">A. Morgan</span>
                </div>
                <div className="redact-line w-62" />
                <div className="redact-stamp">
                  <LockKeyhole size={13} /> Permanently removed
                </div>
              </div>
            </article>

            <article className="bento-card bento-ask">
              <div className="ask-visual">
                <div className="ask-bubble ask-user">Summarize this contract in plain words.</div>
                <div className="ask-bubble ask-bot">
                  <span className="ask-avatar">
                    <Sparkles size={13} />
                  </span>
                  <div>
                    <p>
                      Fieldnote will deliver a nine-page investor update, a reusable template, and a
                      one-day workshop. The total fee is <strong>$4,850</strong>, paid in three
                      milestones. (p. 2)
                    </p>
                    <span className="ask-cite">Grounded in page 2</span>
                  </div>
                </div>
              </div>
              <div className="bento-copy">
                <span className="bento-tag">
                  <Sparkles size={14} /> Ask
                </span>
                <h3>Ask your PDF. Privately.</h3>
                <p>
                  Get a summary, list key points, or find that one clause. The assistant works only
                  from your document, on your device, and cites the page.
                </p>
              </div>
            </article>

            <article className="bento-card bento-small">
              <span className="bento-icon">
                <LayoutGrid size={20} />
              </span>
              <h3>Organize</h3>
              <p>Reorder, rotate, duplicate, delete, extract, or merge pages. Build the document you meant to send.</p>
              <div className="mini-pages" aria-hidden="true">
                <span>1</span>
                <span className="lift">2</span>
                <span>3</span>
              </div>
            </article>

            <article className="bento-card bento-small">
              <span className="bento-icon">
                <Minimize2 size={20} />
              </span>
              <h3>Compress</h3>
              <p>Pick light, balanced, or strong. See the real before-and-after size before you keep the file.</p>
              <div className="size-meter" aria-hidden="true">
                <div className="size-before">
                  <span>Before</span>
                  <i style={{ width: '100%' }} />
                </div>
                <div className="size-after">
                  <span>After</span>
                  <i style={{ width: '38%' }} />
                </div>
              </div>
            </article>

            <article className="bento-card bento-small">
              <span className="bento-icon">
                <ScanText size={20} />
              </span>
              <h3>OCR & convert</h3>
              <p>Read scanned pages, save a searchable PDF, or export clean PNG, JPG, and TXT files.</p>
              <div className="file-chips" aria-hidden="true">
                <span>PDF</span>
                <span>PNG</span>
                <span>JPG</span>
                <span>TXT</span>
              </div>
            </article>

            <article className="bento-card bento-small">
              <span className="bento-icon">
                <LockKeyhole size={20} />
              </span>
              <h3>Lock it down</h3>
              <p>Add a real password with AES-256 encryption. Your password never leaves the browser.</p>
              <div className="password-pill" aria-hidden="true">
                <LockKeyhole size={14} />
                <span>••••••••••</span>
                <em>Protected</em>
              </div>
            </article>
          </div>

          <div className="pill-row" aria-label="All tools included free">
            {TOOL_PILLS.map((pill) => (
              <span className="tool-pill" key={pill}>
                <Check size={13} strokeWidth={2.6} />
                {pill}
              </span>
            ))}
          </div>
        </section>

        <section className="privacy-section" id="privacy">
          <div className="privacy-copy">
            <div className="eyebrow eyebrow-light">
              <span className="eyebrow-dot" />
              Private by architecture
            </div>
            <h2>
              If it doesn’t leave your browser,
              <br />
              <em>it can’t leak from ours.</em>
            </h2>
            <p className="privacy-lede">
              Most free PDF tools are not really free. You pay with an account, a watermark, or a
              copy of your document on someone else’s server. Lume is different by design.
            </p>
            <div className="privacy-points">
              <div>
                <CloudOff size={20} />
                <div>
                  <strong>No uploads</strong>
                  <span>Your file is opened, edited, and saved on this device.</span>
                </div>
              </div>
              <div>
                <Wand2 size={20} />
                <div>
                  <strong>No account, ever</strong>
                  <span>There is no login wall, no email capture, and no usage history.</span>
                </div>
              </div>
              <div>
                <InfinityIcon size={20} />
                <div>
                  <strong>No metering</strong>
                  <span>No daily task count. No document size upsell. No “Pro” button.</span>
                </div>
              </div>
            </div>
          </div>
          <div className="privacy-card">
            <div className="privacy-card-top">
              <span className="privacy-badge">
                <ShieldCheck size={14} /> On-device session
              </span>
              <span className="privacy-live">
                <i /> Local only
              </span>
            </div>
            <div className="privacy-flow">
              <div className="flow-node">
                <Upload size={17} />
                <span>Your file</span>
              </div>
              <div className="flow-line">
                <i />
              </div>
              <div className="flow-node flow-node-accent">
                <FilePenLine size={17} />
                <span>Your browser</span>
              </div>
              <div className="flow-line flow-line-muted">
                <i />
              </div>
              <div className="flow-node flow-node-off">
                <CloudOff size={17} />
                <span>No server</span>
              </div>
            </div>
            <div className="privacy-card-foot">
              <LockKeyhole size={15} />
              Close the tab and the working session is gone. Only your downloaded file remains.
            </div>
          </div>
        </section>

        <section className="how-section">
          <div className="section-head compact">
            <div>
              <div className="eyebrow eyebrow-ink">
                <span className="eyebrow-dot" />
                Three steps. No onboarding.
              </div>
              <h2>
                From “I can’t change this PDF”
                <br />
                to <em>done</em> in a minute.
              </h2>
            </div>
          </div>
          <div className="steps">
            <div className="step">
              <span className="step-num">01</span>
              <h3>Drop in a PDF</h3>
              <p>Use the button, or drag a file anywhere onto the visual. Nothing uploads. It just opens.</p>
            </div>
            <div className="step">
              <span className="step-num">02</span>
              <h3>Do the work</h3>
              <p>Pick a tool, edit on the page, and undo freely. Every change is previewed before you export.</p>
            </div>
            <div className="step">
              <span className="step-num">03</span>
              <h3>Download the result</h3>
              <p>Save the finished PDF, page images, or text. No watermark, no email gate, no timer.</p>
            </div>
          </div>
          <div className="how-cta">
            <button className="btn btn-ink btn-large" type="button" onClick={() => openPicker(false)}>
              Choose a PDF
              <ArrowUpRight size={17} />
            </button>
            <span>
              or{' '}
              <button type="button" className="text-link" onClick={onSample}>
                open the sample document
              </button>{' '}
              and poke around
            </span>
          </div>
        </section>

        <section className="faq-section" id="faq">
          <div className="faq-intro">
            <div className="eyebrow eyebrow-ink">
              <span className="eyebrow-dot" />
              Straight answers
            </div>
            <h2>
              No small print.
              <br />
              <em>Just the useful parts.</em>
            </h2>
            <p>Still curious? Every tool is open to try on the sample document. No sign-up to see for yourself.</p>
            <div className="faq-badges">
              <span>
                <ImageIcon size={14} /> PNG & JPG export
              </span>
              <span>
                <Merge size={14} /> Merge PDFs
              </span>
              <span>
                <ShieldCheck size={14} /> AES-256 lock
              </span>
            </div>
          </div>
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
        </section>
      </main>

      <footer className="landing-footer">
        <div className="footer-brand">
          <Logo light />
          <p>The free PDF studio that keeps your documents to itself.</p>
        </div>
        <div className="footer-links">
          <a href="#toolkit">Toolkit</a>
          <a href="#privacy">Privacy</a>
          <a href="#faq">FAQ</a>
          <a href="https://github.com/moshahaly/lume-pdf" target="_blank" rel="noreferrer">
            Source on GitHub <ArrowUpRight size={13} />
          </a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Lume PDF. Free forever.</span>
          <span>Built for people who would rather not rent their tools.</span>
        </div>
      </footer>
    </div>
  );
}
