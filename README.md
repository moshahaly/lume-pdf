# Lume PDF

**Every PDF tool. None of the invoice.**

Lume PDF is a free, private, browser-based PDF studio. Edit, annotate, organize, sign, fill forms, compress, lock, redact, convert, OCR, and ask questions about a PDF — all on your own device. No uploads, no account, no server, no subscription.

## Why Lume

Most PDF suites put basic tools behind a paywall and push every file through a server. Lume takes the opposite approach:

- **Free tools, no invoice.** Every feature in this repository is available without a plan, trial, watermark, or page limit.
- **Private by design.** Your file is read, changed, and written back in the browser tab. Lume has no backend and no analytics.
- **Designed, not assembled.** A considered editorial interface, bundled typefaces, keyboard shortcuts, undo/redo, and a command palette make the work feel calm instead of crowded.

## Tools

| Area | What you can do |
| --- | --- |
| **Edit & add** | Add text in sans, serif, or handwritten styles; insert PNG/JPG images; draw rectangles, ellipses, lines, and arrows; sketch freehand; drag to move; duplicate, delete, or nudge with the keyboard. Double-click text to rewrite it. |
| **Annotate** | Highlight passages, place sticky notes, mark up with shapes, and keep comments separate from the page content until export. |
| **Organize** | Reorder pages, rotate left or right, duplicate, delete, merge another PDF, add images as pages, and extract a page range as a new PDF. |
| **Sign** | Draw with mouse, pen, or finger; type a signature in three styles; or upload a signature image. Lume trims whitespace, removes white backgrounds, and embeds the signature into the PDF. Add today's date in one click. |
| **Forms** | Fill standard AcroForm text fields, checkboxes, dropdowns, and radio groups. Values are written back into the exported PDF. |
| **Convert & OCR** | Export pages as PNG or JPG (ZIP for multiple pages), extract readable text as `.txt`, recognize scanned pages with OCR, and download a searchable PDF or the recognized text. |
| **Compress** | Pick Light, Balanced, or Strong. Lume shows the real before/after size and lets you download only if you like the result. |
| **Protect & redact** | Set a password for AES-256 encryption on download. Draw redaction boxes over sensitive areas; on download Lume flattens the pages and burns the boxes in. |
| **Ask Lume** | An on-device assistant that summarizes the document, lists key points, pulls out dates and amounts, finds quoted phrases, and answers keyword questions with page citations. |
| **Editor ergonomics** | Full-text search with page snippets, a command palette, undo/redo, zoom and fit controls, page thumbnails, a private-session toast, and keyboard shortcuts (`Ctrl/⌘+F`, `Ctrl/⌘+K`, `Ctrl/⌘+S`, `Ctrl/⌘+Z`, `Ctrl/⌘+Shift+Z`, `G`, arrow nudges, `Delete`). |

## Read this before you rely on it

Lume is useful, but it is not a replacement for every part of a desktop PDF suite. The trade-offs are deliberate and visible in the UI:

- **Edits are overlays.** New text, images, shapes, and signatures sit on top of the original page. Lume does not reflow or rewrite existing paragraphs in place, and it does not replace an embedded paragraph as editable text.
- **Compression rasterizes pages.** Compressed PDFs are rebuilt as images, so their text layer is removed. That is what makes the size reduction possible; keep the original if you need selectable text.
- **Redaction flattens pages.** Redacted output is rebuilt as images with the boxes burned in, and the original text layer is gone. Verify the downloaded file before you share it.
- **Password lock is applied on download.** Encryption uses AES-256. Lume cannot open PDFs that are already password-protected; unlock them in another tool first. Lume does not add permissions or owner-password restrictions.
- **No Office conversion.** Lume does not open or export `.docx`, `.xlsx`, or `.pptx` files, and it does not include Word/Excel/PowerPoint conversion. The Convert panel says so.
- **Forms need the original page order.** Values are written when page order and rotations are unchanged. If you reorder or rotate pages, the Forms panel warns you and leaves fields unfilled for that export.
- **OCR is English-only and needs a one-time model download.** The first OCR run fetches the English model and Tesseract worker assets from public CDNs. Page processing happens locally. Accuracy depends on scan quality.
- **Ask Lume is extractive, not generative.** It quotes and ranks text found in the PDF; it does not compose new prose or reason beyond the extracted text. Scans need OCR first. Citations point to the page, not to exact highlighted words.
- **Performance depends on your device.** Everything runs in one browser tab, so very large or heavily scanned PDFs can be slow or memory-hungry. The main JS bundle is about 2 MB (about 755 KB gzipped), plus the PDF.js worker and lazily loaded OCR assets.
- **Verified in Chromium.** The editor is built for current desktop browsers. Firefox and Safari, touch layouts, and very small screens have not been verified.

## Privacy model

1. A file you open is read into memory in the tab. Nothing is sent to a server.
2. Rendering uses PDF.js; editing, merging, compressing, redaction, and export use pdf-lib in the browser.
3. Font TTFs are downloaded once at install time by `scripts/fetch-fonts.mjs` and served from your own build. Nothing is fetched at runtime for normal editing.
4. If you choose OCR, the first run fetches the Tesseract model/worker files from public CDNs. OCR page images and recognized text stay on your device.
5. There is no login, database, telemetry, or backend to receive a document.
6. Your original file on disk is never modified. Lume downloads a new file.

## Getting started

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

`npm install` runs a small post-install script that downloads the three open-source TTF fonts (Manrope, Newsreader, Caveat) from the Google Fonts repository into `src/assets/fonts/`. They are not committed to git; re-run `npm run fonts` if that download was interrupted. After the fonts are in place, the app needs no network for normal editing.

Open the local URL Vite prints (defaults to `http://localhost:3000`). Click **Try the sample** to explore the editor, or drop in a PDF.

```bash
npm run typecheck
npm run build
npm run preview
```

The built static site is written to `dist/` and can be hosted on any static host.

## Project map

```text
src/
  App.tsx                  Landing ↔ editor session switch
  components/Landing.tsx   Marketing page, hero, feature grid, FAQ
  components/Logo.tsx      Lume mark
  editor/Editor.tsx        Document state, handlers, export, search, palette logic, shortcuts
  editor/EditorCore.ts     History reducer, tool labels, icons, and constants
  editor/EditorView.tsx    Editor shell, tool rail, page canvas, search, palette and toasts
  editor/PageView.tsx      PDF.js page rendering, annotation/markup plane, forms overlay
  editor/ToolPanel.tsx     Tool panel shell and tab switch
  editor/ToolPanelShared.tsx    Panel props, shared tiles, swatches, sliders, banners
  editor/ToolPanelPanelsA.tsx   Edit, Annotate, and Organize panels
  editor/ToolPanelPanelsB.tsx   Convert/OCR and Sign panels
  editor/ToolPanelPanelsC.tsx   Forms, Compress, Protect, and Ask panels
  lib/pdfEngine.ts         Load, merge, build edited PDF, rasterize, redact, encrypt, export
  lib/assistant.ts         On-device extractive assistant and retrieval
  lib/sample.ts            Generates the bundled three-page sample document
  lib/pdfjs.ts             PDF.js worker setup and text extraction
  lib/geometry.ts          Rotation mapping, coordinate transforms, downloads, errors
  styles/                  Base tokens, landing, editor, and panel styles
  assets/fonts/            TTFs downloaded at install time for preview and PDF embedding
scripts/fetch-fonts.mjs    Post-install font downloader (not committed font binaries)
```

## Verification

There is no automated test suite yet. The following flows were checked by hand in Chromium during development, including inspecting exported files:

- Landing page and editor render at desktop width without console errors.
- Add text, edit existing text, highlight, move, duplicate, delete, and undo/redo; exported PDF contains the added text.
- Organize: merge, rotate, duplicate, delete, reorder, and extract pages; extracted PDF has the chosen pages and rotation.
- Sign: draw, type, and upload signatures; export embeds the drawn signature and date.
- Forms: fill a text field, checkbox, and dropdown; exported PDF stores the values.
- Convert: plain-text export, PNG page ZIP, image-to-PDF, and OCR on an image-only scan; searchable PDF and OCR text contain the recognized invoice details.
- Compress: sample PDF shrank from 278 KB to 126 KB (55%) with Balanced; result opens and has three pages.
- Protect & redact: downloaded PDF uses AES-256, unlocks with the correct password, rejects a wrong password, and contains no extractable text after redaction.
- Ask Lume: summary, key points, due date, total project fee, and quoted/keyword questions return clean citations.
- Search, command palette, keyboard shortcuts, and undo/redo.

Still unverified or limited: Firefox/Safari, mobile layouts, huge files, already-encrypted PDFs, non-English OCR, and real-world forms with unusual field types beyond text, checkbox, dropdown, and radio.

## Tech

React 19, Vite 8, TypeScript, PDF.js (`pdfjs-dist`), pdf-lib with fontkit, `pdf-lib-encrypt` for AES-256, Tesseract.js for OCR, JSZip, Lucide icons. Fonts: Manrope, Newsreader, and Caveat (SIL Open Font License), served by Fontsource for the interface and downloaded as TTFs for PDF embedding.

Lume PDF is an independent project. It is not affiliated with Adobe or PDFgear; "Adobe Acrobat–level" describes the ambition of the tool set, not a benchmark or endorsement.

## License

MIT © 2026 moshahaly. See [LICENSE](LICENSE).
