import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  Check,
  Download,
  FileDown,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Images,
  Info,
  LoaderCircle,
  PenLine,
  Plus,
  ScanText,
  ShieldCheck,
} from 'lucide-react';
import type { PendingSignature } from './PageView';
import {
  downloadBlob,
  downloadBytes,
  friendlyError,
  parsePageSelection,
} from '../lib/geometry';
import {
  exportPageImages,
  extractPdfText,
  mergePdfBytes,
  renderPdfPageCanvas,
} from '../lib/pdfEngine';
import { pdfjsLib } from '../lib/pdfjs';
import {
  SIGNATURE_INKS,
  SwatchRow,
  ActiveBanner,
  PanelTabs,
} from './ToolPanelShared';
import type { ToolPanelProps } from './ToolPanelShared';

/* ---------------------------------------------------------- Convert panel */

export function ConvertPanel(props: ToolPanelProps) {
  const [job, setJob] = useState<'png' | 'jpg' | 'txt' | 'images' | null>(null);
  const [range, setRange] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState('');
  const [ocrError, setOcrError] = useState('');
  const [ocrResult, setOcrResult] = useState<{ text: string; pdfBytes: Uint8Array | null; x: number } | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'export' | 'ocr' | 'images'>('export');

  async function exportImages(format: 'png' | 'jpg') {
    setJob(format);
    try {
      const bytes = await props.getSafeBytes();
      const pages = await exportPageImages(bytes, format, 2, 0.92);
      if (pages.length === 1) {
        downloadBlob(pages[0].blob, `${props.fileNameBase}-page-01.${format}`);
      } else {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        pages.forEach((page) => zip.file(page.name, page.blob));
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(blob, `${props.fileNameBase}-${format}.zip`);
      }
      props.onToast(`Exported ${pages.length} ${format.toUpperCase()} ${pages.length === 1 ? 'page' : 'pages'}.`);
    } catch (error) {
      props.onToast(friendlyError(error));
    } finally {
      setJob(null);
    }
  }

  async function exportText() {
    setJob('txt');
    try {
      const bytes = await props.getSafeBytes();
      const pages = await extractPdfText(bytes);
      const text = pages
        .map((page, index) => `--- Page ${index + 1} ---\n${page || '(no readable text)'}`)
        .join('\n\n');
      downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${props.fileNameBase}.txt`);
      props.onToast('Text file exported.');
    } catch (error) {
      props.onToast(friendlyError(error));
    } finally {
      setJob(null);
    }
  }

  async function addImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    setJob('images');
    try {
      await props.onAddImages(files);
    } finally {
      setJob(null);
    }
  }

  async function runOcr() {
    const trimmed = range.trim();
    const positions = trimmed ? parsePageSelection(trimmed, props.pages.length) : props.pages.map((_, index) => index);
    if (!positions.length) {
      setOcrError('Enter valid page numbers like 1-3, or leave the box empty for every page.');
      return;
    }
    setOcrError('');
    setOcrResult(null);
    setOcrRunning(true);
    setOcrProgress('Preparing the OCR engine…');
    let worker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | null = null;
    let pdf: PDFDocumentProxy | null = null;
    try {
      const bytes = await props.getSafeBytes();
      pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
      const { createWorker } = await import('tesseract.js');
      let activeIndex = 0;
      worker = await createWorker('eng', undefined, {
        logger: (message) => {
          if (message.status === 'recognizing text') {
            const overall = ((activeIndex + (message.progress || 0)) / positions.length) * 100;
            setOcrProgress(`Reading page ${positions[activeIndex] + 1} · ${Math.round(overall)}%`);
          } else if (/load|download|initial/i.test(message.status)) {
            setOcrProgress('Preparing the English OCR model (first run only)…');
          }
        },
      });

      const texts: string[] = [];
      const pdfParts: Uint8Array[] = [];
      for (let i = 0; i < positions.length; i += 1) {
        activeIndex = i;
        const pos = positions[i];
        setOcrProgress(`Rendering page ${pos + 1}…`);
        const canvas = await renderPdfPageCanvas(pdf, pos + 1, 2);
        setOcrProgress(`Reading page ${pos + 1}…`);
        const result = await worker.recognize(canvas, { pdfTitle: `Lume OCR - page ${pos + 1}` }, { text: true, pdf: true });
        texts.push(result.data.text.trim());
        props.onOcrComplete(pos, result.data.text);
        if (result.data.pdf && result.data.pdf.length) {
          pdfParts.push(new Uint8Array(result.data.pdf));
        }
      }

      const text = texts
        .map((page, index) => `--- Page ${positions[index] + 1} ---\n${page || '(no text recognized)'}`)
        .join('\n\n');
      let searchable: Uint8Array | null = null;
      if (pdfParts.length) {
        searchable =
          pdfParts.length === 1 ? pdfParts[0] : await mergePdfBytes(pdfParts[0], pdfParts.slice(1));
      }
      setOcrResult({ text, pdfBytes: searchable, x: positions.length });
      props.onToast(`OCR finished for ${positions.length} ${positions.length === 1 ? 'page' : 'pages'}.`);
    } catch (error) {
      console.error('OCR failed', error);
      setOcrError(friendlyError(error));
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // The worker may already be closed.
        }
      }
      if (pdf) {
        try {
          await pdf.cleanup();
        } catch {
          // Ignore cleanup errors.
        }
      }
      setOcrRunning(false);
      setOcrProgress('');
    }
  }

  return (
    <>
      <p className="panel-intro">
        Take your edits with you. Export page images, plain text, or a searchable PDF from scans.
      </p>
      <PanelTabs
        tabs={[
          { id: 'export', label: 'Export' },
          { id: 'ocr', label: 'OCR' },
          { id: 'images', label: 'Images' },
        ]}
        value={tab}
        onChange={setTab}
        label="Convert sections"
      />

      {tab === 'export' && (
        <>
      <div className="panel-section">
        <h3>Export this PDF as</h3>
        <div className="export-grid">
          <button type="button" className="export-card" disabled={job !== null} onClick={() => void exportImages('png')}>
            <span className="export-icon">
              {job === 'png' ? <LoaderCircle size={19} className="spin" /> : <ImageIcon size={19} />}
            </span>
            <strong>PNG pages</strong>
            <span>Crisp images, 2× resolution</span>
          </button>
          <button type="button" className="export-card" disabled={job !== null} onClick={() => void exportImages('jpg')}>
            <span className="export-icon">
              {job === 'jpg' ? <LoaderCircle size={19} className="spin" /> : <Images size={19} />}
            </span>
            <strong>JPG pages</strong>
            <span>Smaller files, ZIP for multi-page</span>
          </button>
          <button type="button" className="export-card" disabled={job !== null} onClick={() => void exportText()}>
            <span className="export-icon">
              {job === 'txt' ? <LoaderCircle size={19} className="spin" /> : <FileText size={19} />}
            </span>
            <strong>Plain text</strong>
            <span>Extract readable text as .txt</span>
          </button>
        </div>
      </div>
        </>
      )}

      {tab === 'ocr' && (
      <div className="panel-section">
        <h3>OCR for scans</h3>
        <p className="section-hint">
          Turn scanned pages into text and a searchable PDF. English model. Runs on your device after
          a one-time model download.
        </p>
        <label className="text-field">
          <span className="field-label">Pages</span>
          <input
            type="text"
            value={range}
            onChange={(event) => setRange(event.target.value)}
            placeholder={`All pages (${props.pages.length})`}
            disabled={ocrRunning}
          />
        </label>
        <button type="button" className="btn btn-ink btn-block" disabled={ocrRunning || job !== null} onClick={() => void runOcr()}>
          {ocrRunning ? <LoaderCircle size={16} className="spin" /> : <ScanText size={16} />}
          {ocrRunning ? 'Reading pages…' : 'Run OCR'}
        </button>
        {ocrRunning && ocrProgress && <p className="progress-line">{ocrProgress}</p>}
        {ocrError && (
          <p className="field-error">
            {ocrError} OCR needs a network connection the first time to download the English model.
          </p>
        )}
        {ocrResult && (
          <div className="result-card">
            <div className="result-head">
              <Check size={16} />
              <div>
                <strong>OCR complete</strong>
                <span>{ocrResult.x} {ocrResult.x === 1 ? 'page' : 'pages'} recognized. OCR text is now available to Ask Lume.</span>
              </div>
            </div>
            <div className="result-actions">
              {ocrResult.pdfBytes && (
                <button
                  type="button"
                  className="btn btn-ink btn-small"
                  onClick={() => downloadBytes(ocrResult.pdfBytes as Uint8Array, `${props.fileNameBase}-searchable.pdf`)}
                >
                  <Download size={14} /> Searchable PDF
                </button>
              )}
              <button
                type="button"
                className="soft-btn"
                onClick={() => downloadBlob(new Blob([ocrResult.text], { type: 'text/plain;charset=utf-8' }), `${props.fileNameBase}-ocr.txt`)}
              >
                <FileDown size={14} /> OCR text
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {tab === 'images' && (
      <div className="panel-section">
        <h3>Images to PDF</h3>
        <p className="section-hint">PNG or JPG images become new pages at the end of this PDF.</p>
        <button type="button" className="soft-btn soft-btn-wide" disabled={job !== null || props.busy} onClick={() => imageInput.current?.click()}>
          {job === 'images' ? <LoaderCircle size={15} className="spin" /> : <Images size={15} />}
          Add images as pages
        </button>
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg"
          multiple
          className="visually-hidden"
          onChange={(event) => void addImages(event)}
        />
      </div>
      )}

      <div className="tip-card">
        <Info size={15} />
        <p>
          <strong>Heads up:</strong> PNG and JPG export shows your edits. Word, Excel, and PowerPoint
          conversion is not included.
        </p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------ Sign panel */

function trimToSignature(source: HTMLCanvasElement, targetWidth: number): PendingSignature | null {
  const ctx = source.getContext('2d');
  if (!ctx) return null;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = Math.round(Math.max(8, source.height * 0.06));
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = w + pad * 2;
  out.height = h + pad * 2;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.drawImage(source, minX, minY, w, h, pad, pad, w, h);
  return {
    dataUrl: out.toDataURL('image/png'),
    width: targetWidth,
    height: targetWidth * (out.height / out.width),
  };
}

async function fileToSignature(file: File): Promise<PendingSignature> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1100;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (luminance > 236 && spread < 26) {
      d[i + 3] = 0;
    } else if (luminance > 188 && spread < 34) {
      d[i + 3] = Math.round(d[i + 3] * Math.min(1, (236 - luminance) / 48));
    }
  }
  ctx.putImageData(img, 0, 0);
  const result = trimToSignature(canvas, 175);
  if (!result) throw new Error('No dark ink was found in that image.');
  return result;
}

async function typedSignature(name: string, style: 'hand' | 'serif' | 'clean'): Promise<PendingSignature | null> {
  const clean = name.trim();
  if (!clean) return null;
  const fontSpec =
    style === 'hand'
      ? '400 92px "Caveat", cursive'
      : style === 'serif'
        ? 'italic 500 82px "Newsreader Variable", Georgia, serif'
        : '700 66px "Manrope Variable", sans-serif';
  try {
    await document.fonts.load(fontSpec, clean);
  } catch {
    // Fall back to the closest available font.
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = fontSpec;
  const metrics = ctx.measureText(clean);
  const width = Math.ceil(metrics.width) + 64;
  const height = style === 'hand' ? 180 : 160;
  canvas.width = width;
  canvas.height = height;
  const draw = canvas.getContext('2d');
  if (!draw) return null;
  draw.font = fontSpec;
  draw.fillStyle = '#172a4f';
  draw.textBaseline = 'middle';
  draw.fillText(clean, 32, height * 0.5);
  return trimToSignature(canvas, 210);
}

export function SignPanel(props: ToolPanelProps) {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedName, setTypedName] = useState('');
  const [typeStyle, setTypeStyle] = useState<'hand' | 'serif' | 'clean'>('hand');
  const [ink, setInk] = useState(SIGNATURE_INKS[0]);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<[number, number] | null>(null);
  const usedRef = useRef(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const signature = props.signature;

  const prepareCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.8;
    usedRef.current = false;
  };

  useEffect(() => {
    if (tab === 'draw') prepareCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, ink]);

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    ];
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    const canvas = event.currentTarget;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    prepareCanvas();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.8;
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    usedRef.current = true;
    lastRef.current = pointFromEvent(event);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = event.currentTarget;
    const ctx = canvas.getContext('2d');
    const last = lastRef.current;
    if (!ctx || !last) return;
    const pt = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(last[0], last[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.stroke();
    lastRef.current = pt;
  }

  function onPointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore capture errors.
    }
    if (usedRef.current && canvasRef.current) {
      const sig = trimToSignature(canvasRef.current, 190);
      if (sig) {
        setError('');
        props.onSetSignature(sig);
      }
    }
  }

  function clearPad() {
    prepareCanvas();
    setError('');
  }

  async function useTyped() {
    if (!typedName.trim()) {
      setError('Type your name first.');
      return;
    }
    const sig = await typedSignature(typedName, typeStyle);
    if (sig) {
      setError('');
      props.onSetSignature(sig);
    }
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const sig = await fileToSignature(file);
      setError('');
      props.onSetSignature(sig);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const dateLabel = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <p className="panel-intro">
        Draw, type, or upload a signature once. Then click the page to place it. It stays in this
        browser only.
      </p>

      {signature ? (
        <div className="signature-ready">
          <span className="signature-ready-label">Your signature is ready</span>
          <div className="signature-preview-box">
            <img src={signature.dataUrl} alt="Signature preview" />
          </div>
          {props.insertMode === 'signature' && (
            <ActiveBanner>
              Click the page to place your signature. Drag it to adjust. <kbd>Esc</kbd> to stop
            </ActiveBanner>
          )}
          <div className="signature-ready-actions">
            <button type="button" className="btn btn-accent btn-small" onClick={() => props.onSetInsertMode('signature')}>
              <PenLine size={15} /> {props.insertMode === 'signature' ? 'Click the page' : 'Place on page'}
            </button>
            <button
              type="button"
              className="soft-btn"
              onClick={() => {
                props.onSetSignature(null);
                if (props.insertMode === 'signature') props.onSetInsertMode('select');
              }}
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <>
          <PanelTabs
            tabs={[
              { id: 'draw', label: 'Draw' },
              { id: 'type', label: 'Type' },
              { id: 'upload', label: 'Upload' },
            ]}
            value={tab}
            onChange={(next) => {
              setTab(next);
              setError('');
            }}
            label="Signature method"
          />

          {tab === 'draw' && (
            <div className="sign-pad-wrap">
              <canvas
                ref={canvasRef}
                width={560}
                height={230}
                className="sign-pad"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                aria-label="Signature drawing pad"
              />
              <div className="sign-pad-under">
                <span>Sign with your mouse, pen, or finger</span>
                <button type="button" className="mini-btn" onClick={clearPad}>
                  Clear
                </button>
              </div>
              <div className="field-row">
                <span className="field-label">Ink</span>
                <SwatchRow colors={SIGNATURE_INKS} value={ink} onChange={(color) => color && setInk(color)} />
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="sign-type-wrap">
              <label className="text-field">
                <span className="field-label">Your name</span>
                <input
                  type="text"
                  value={typedName}
                  onChange={(event) => setTypedName(event.target.value)}
                  placeholder="e.g. Alex Morgan"
                  maxLength={42}
                />
              </label>
              <div className="seg-control type-styles" role="group" aria-label="Signature style">
                {(
                  [
                    ['hand', 'Handwritten'],
                    ['serif', 'Editorial'],
                    ['clean', 'Clean'],
                  ] as Array<['hand' | 'serif' | 'clean', string]>
                ).map(([key, label]) => (
                  <button key={key} type="button" className={typeStyle === key ? 'is-active' : ''} onClick={() => setTypeStyle(key)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className={`typed-preview typed-preview-${typeStyle}`}>{typedName.trim() || 'Alex Morgan'}</div>
              <button type="button" className="btn btn-ink btn-block" onClick={() => void useTyped()}>
                Use this signature
              </button>
            </div>
          )}

          {tab === 'upload' && (
            <div className="sign-upload-wrap">
              <button type="button" className="upload-drop" onClick={() => uploadRef.current?.click()}>
                <FilePlus2 size={22} />
                <strong>Choose a signature image</strong>
                <span>PNG or JPG with dark ink on a light background. We remove the white for you.</span>
              </button>
              <input ref={uploadRef} type="file" accept="image/png,image/jpeg" className="visually-hidden" onChange={(event) => void handleUpload(event)} />
            </div>
          )}
          {error && <p className="field-error">{error}</p>}
        </>
      )}

      <div className="panel-section">
        <h3>Quick add</h3>
        <button type="button" className="soft-btn soft-btn-wide" onClick={props.onAddDate}>
          <Plus size={15} /> Add today’s date ({dateLabel})
        </button>
      </div>

      <div className="tip-card">
        <ShieldCheck size={15} />
        <p>
          <strong>Private by default.</strong> Signatures are drawn or stored on this device and
          embedded directly into the PDF you download.
        </p>
      </div>
    </>
  );
}
