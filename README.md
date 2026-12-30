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
| **Edit & add** | Rewrite text that already exists in the PDF, line by line: choose **Edit text**, click a line, and type. Lume samples the line's ink and background colour, covers the old line, and writes the replacement on the same baseline. Add new text in sans, serif, or handwritten styles; insert PNG/JPG images; then select a placed image to drag its corner handles to resize, rotate it with the round handle or 90° buttons, flip it, change opacity, or replace it. Draw rectangles, ellipses, lines, and arrows; sketch freehand; drag to move; duplicate, delete, or nudge with the keyboard. Double-click a text box, note, or edited line to rewrite it. |
| **Annotate** | Highlight passages, place sticky notes, mark up with shapes, and keep comments separate from the page content until export. |
| **Organize** | Reorder pages, rotate left or right, duplicate, delete, merge another PDF, add images as pages, and extract a page range as a new PDF. |
| **Sign** | Draw with mouse, pen, or finger; type a signature in three styles; or upload a signature image. Lume trims whitespace, removes white backgrounds, and embeds the signature into the PDF. Add today's date in one click. |
| **Forms** | Fill standard AcroForm text fields, checkboxes, dropdowns, and radio groups. Values are written back into the exported PDF. |
| **Convert & OCR** | Export pages as PNG or JPG (ZIP for multiple pages), extract readable text as `.txt`, recognize scanned pages with OCR, and download a searchable PDF or the recognized text. |
| **Compress** | Pick Light, Balanced, or Strong. Lume shows the real before/after size and lets you download only if you like the result. |
| **Protect & redact** | Set a password for AES-256 encryption on download. Draw redaction boxes over sensitive areas; on download Lume flattens the pages and burns the boxes in. |
| **Ask Lume** | An on-device assistant that summarizes the document, lists key points, pulls out dates and amounts, finds quoted phrases, and answers keyword questions with page citations. |
| **Settings** | Open the pinned **Settings** tab to choose the page layout: **Tabs** (default) shows one page at a time with a page tab strip, while **Scrolling** keeps the continuous page stack. Also switch interface density (Comfortable or Compact), reduce motion, or reset to defaults. Preferences are stored in this browser only. |
| **Editor ergonomics** | Horizontal workspace tabs keep every tool one click away. Tool panels group their controls under sub-tabs instead of one long scroll. Full-text search with page snippets, a command palette, undo/redo, zoom and fit controls, page thumbnails, a private-session toast, and keyboard shortcuts (`Ctrl/⌘+F`, `Ctrl/⌘+K`, `Ctrl/⌘+S`, `Ctrl/⌘+Z`, `Ctrl/⌘+Shift+Z`, `G`, arrow nudges, `Delete`). |

## Read this before you rely on it

Lume is useful, but it is not a replacement for every part of a desktop PDF suite. The trade-offs are deliberate and visible in the UI:

- **Text edits cover lines; they do not reflow paragraphs.** In-place editing is line by line. Lume paints a sampled background rectangle over the original line and draws the replacement text on top. The word wrap is recalculated for the new text, so a much longer line can spill into the space below. The old line is covered visually but stays in the PDF's text layer underneath, and the replacement font is matched approximately from the original style (not embedded exactly). Very small text, rotated or vertical text, and text over gradients or photos may not match perfectly. Delete the edit to restore the original line. New text boxes, images, shapes, and signatures are overlays on top of the original page.
- **Image editing applies to images placed with Lume.** Resize, rotation, flip, opacity, and replace work on PNG/JPG images you add in Edit or Sign. Lume does not extract or edit pictures that are already embedded in the source PDF.
- **Compression rasterizes pages.** Compressed PDFs are rebuilt as images, so their text layer is removed. That is what makes the size reduction possible; keep the original if you need selectable text.
- **Redaction flattens pages.** Redacted output is rebuilt as images with the boxes burned in, and the original text layer is gone. Verify the downloaded file before you share it.
- **Password lock is applied on download.** Encryption uses AES-256. Lume cannot open PDFs that are already password-protected; unlock them in another tool first. Lume does not add permissions or owner-password restrictions.
- **No Office conversion.** Lume does not open or export `.docx`, `.xlsx`, or `.pptx` files, and it does not include Word/Excel/PowerPoint conversion. The Convert panel says so.
- **Forms need the original page order.** Values are written when page order and rotations are unchanged. If you reorder or rotate pages, the Forms panel warns you and leaves fields unfilled for that export.
- **OCR is English-only and needs a one-time model download.** The first OCR run fetches the English model and Tesseract worker assets from public CDNs. Page processing happens locally. Accuracy depends on scan quality.
- **Ask Lume is extractive, not generative.** It quotes and ranks text found in the PDF; it does not compose new prose or reason beyond the extracted text. Scans need OCR first. Citations point to the page, not to exact highlighted words.
- **Performance depends on your device.** Everything runs in one browser tab, so very large or heavily scanned PDFs can be slow or memory-hungry. The main JS bundle is about 2 MB (about 760 KB gzipped), plus the PDF.js worker and lazily loaded OCR assets.
- **Verified in Chromium.** The editor is built for current desktop browsers. On phones and narrow windows (760 px and below), the top workspace tabs are replaced by a floating bottom sheet with a horizontal tool switcher (including Settings) and a compact dock for pages and zoom. The page tab strip stays above the page on phones. The phone layout was checked in Chromium at 390 px and 320 px wide, not on a physical touch device. Firefox and Safari have not been verified.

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
  editor/editorHelpers.ts  Image file reading, search matches, palette commands, form previews
  editor/editorShortcuts.ts Keyboard shortcuts, date text box, annotation counts
  editor/useAsk.ts         On-device assistant chat state and OCR text cache
  editor/useSettings.ts    Local page-layout, density, and motion preferences
  editor/ToolPanelSettings.tsx  Settings panel (Workspace and Interface sub-tabs)
  editor/EditorView.tsx    Editor shell, workspace tabs, page tabs, page canvas, search, palette and toasts
  editor/PageView.tsx      PDF.js page rendering, annotation plane, clickable text-line layer, form previews
  editor/PageSelectionTools.tsx Selected-image handles and floating annotation actions
  editor/pageHelpers.ts    Text-line colour sampling, text measuring, drag types
  editor/EditingTextArea.tsx Inline editor for text boxes, notes, and rewritten lines
  editor/ToolPanel.tsx     Tool panel shell, mobile bottom-sheet tabs, and panel switch
  editor/ToolPanelShared.tsx    Panel props, shared tiles, swatches, sliders, banners, panel tabs
  editor/ToolPanelPanelsA.tsx   Edit, Annotate, and Organize panels
  editor/ToolPanelPanelsB.tsx   Convert/OCR and Sign panels
  editor/ToolPanelPanelsC.tsx   Forms, Compress, Protect, and Ask panels
  lib/pdfEngine.ts         Load, merge, build edited PDF, rasterize, redact, encrypt, export
  lib/assistant.ts         On-device extractive assistant and retrieval
  lib/sample.ts            Generates the bundled three-page sample document
  lib/pdfjs.ts             PDF.js worker setup, plain-text extraction, and clickable text-line geometry
  lib/geometry.ts          Rotation mapping, coordinate transforms, downloads, errors
  styles/                  Base tokens, landing, editor, panel, and tab styles (tabs.css)
  assets/fonts/            TTFs downloaded at install time for preview and PDF embedding
scripts/fetch-fonts.mjs    Post-install font downloader (not committed font binaries)
```

## Verification

There is no automated test suite yet. The following flows were checked by hand in Chromium during development, including inspecting exported files:

- Landing page and editor render at desktop width without console errors.
- Tabbed workspace: top tool tabs include a pinned Settings tab; page tabs show one page at a time, Scrolling renders all pages, and switching back to Tabs returns to the active page; panel sub-tabs switch Edit, Annotate, Organize, Convert, Sign, Protect, and Settings sections; Compact density and Reduced motion persist in localStorage and Reset to defaults restores them.
- Add new text, highlight, move, duplicate, delete, and undo/redo; exported PDF contains the added text.
- Edit an existing line in place (Edit text → click a line → rewrite); the original line is covered, the replacement stays in place, the exported PDF reopens with the new words, and deleting the edit restores the line.
- Image editing: insert a PNG, resize it from the corner handle, rotate it with the round handle and 90° buttons, flip it, and replace it; the exported PDF shows the same size, angle, and flip.
- Phone layout at 390 px: top workspace tabs are hidden, the page tab strip stays above the page and switches the single visible page, the bottom sheet leaves the page visible above it, all ten tabs (including Settings) work from the horizontal tool switcher, Ask opens at the same sheet height, and the dock hides and reopens the sheet.
- Organize: merge, rotate, duplicate, delete, reorder, and extract pages; extracted PDF has the chosen pages and rotation.
- Sign: draw, type, and upload signatures; export embeds the drawn signature and date.
- Forms: fill a text field, checkbox, and dropdown; exported PDF stores the values.
- Convert: plain-text export, PNG page ZIP, image-to-PDF, and OCR on an image-only scan; searchable PDF and OCR text contain the recognized invoice details.
- Compress: sample PDF shrank from 278 KB to 126 KB (55%) with Balanced; result opens and has three pages.
- Protect & redact: downloaded PDF uses AES-256, unlocks with the correct password, rejects a wrong password, and contains no extractable text after redaction.
- Ask Lume: summary, key points, due date, total project fee, and quoted/keyword questions return clean citations.
- Search, command palette, keyboard shortcuts, and undo/redo.

Still unverified or limited: Firefox/Safari, physical touch devices, landscape phone sizes, huge files, already-encrypted PDFs, non-English OCR, embedded image extraction, text over gradients or photos, and real-world forms with unusual field types beyond text, checkbox, dropdown, and radio.

## Tech

React 19, Vite 8, TypeScript, PDF.js (`pdfjs-dist`), pdf-lib with fontkit, `pdf-lib-encrypt` for AES-256, Tesseract.js for OCR, JSZip, Lucide icons. Fonts: Manrope, Newsreader, and Caveat (SIL Open Font License), served by Fontsource for the interface and downloaded as TTFs for PDF embedding.

Lume PDF is an independent project. It is not affiliated with Adobe or PDFgear; "Adobe Acrobat–level" describes the ambition of the tool set, not a benchmark or endorsement.

## License

MIT © 2026 moshahaly. See [LICENSE](LICENSE).
