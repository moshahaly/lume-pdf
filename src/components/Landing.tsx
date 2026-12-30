import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  House,
  Info,
  Play,
  Upload,
} from 'lucide-react';
import { Logo } from './Logo';

interface LandingProps {
  onOpen: (files: File[]) => void;
  onSample: () => void;
}

type TabId = 'home' | 'about';

const TABS: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'about', label: 'About', icon: Info },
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

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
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
          <Logo light />
        </button>
        <button type="button" className="app-bar-btn" onClick={openPicker}>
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
                Edit, annotate, sign, and convert PDFs in your browser. Free, with no uploads or
                sign-up.
              </p>
              <div className="home-actions">
                <button type="button" className="app-btn app-btn-primary" onClick={openPicker}>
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
          </section>
        )}

        {tab === 'about' && (
          <section className="app-screen" aria-label="About">
            <div className="screen-head">
              <span className="app-kicker">About</span>
              <h2>
                Free PDF tools that <em>respect your files.</em>
              </h2>
              <p>
                Lume PDF is an independent, browser-based PDF studio. Every tool is free and runs on
                your device.
              </p>
            </div>

            <div className="about-card">
              <div className="about-brand">
                <Logo />
                <span className="about-version">Version 1.0</span>
              </div>
              <p>
                Edit, annotate, organize, sign, fill forms, compress, redact, convert, and ask
                questions. All in your browser.
              </p>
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
