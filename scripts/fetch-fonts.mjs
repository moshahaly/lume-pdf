#!/usr/bin/env node
/**
 * Downloads the open-source TTF fonts that Lume embeds into PDFs.
 * They are not committed to git; this runs automatically after `npm install`
 * and skips any font that is already present. No document data is involved.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'assets', 'fonts');

const FONTS = [
  {
    file: 'Manrope.ttf',
    minBytes: 120_000,
    urls: [
      'https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/Manrope%5Bwght%5D.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/manrope/Manrope%5Bwght%5D.ttf',
    ],
  },
  {
    file: 'Newsreader.ttf',
    minBytes: 300_000,
    urls: [
      'https://raw.githubusercontent.com/google/fonts/main/ofl/newsreader/Newsreader%5Bopsz%2Cwght%5D.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/newsreader/Newsreader%5Bopsz%2Cwght%5D.ttf',
    ],
  },
  {
    file: 'Caveat.ttf',
    minBytes: 250_000,
    urls: [
      'https://raw.githubusercontent.com/google/fonts/main/ofl/caveat/Caveat%5Bwght%5D.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/caveat/Caveat%5Bwght%5D.ttf',
    ],
  },
];

async function alreadyPresent(target, minBytes) {
  try {
    const bytes = await readFile(target);
    return bytes.length >= minBytes && bytes.subarray(0, 4).toString('latin1') !== 'wOF2';
  } catch {
    return false;
  }
}

await mkdir(dir, { recursive: true });
let failed = false;

for (const font of FONTS) {
  const target = path.join(dir, font.file);
  if (await alreadyPresent(target, font.minBytes)) {
    continue;
  }
  let saved = false;
  for (const url of font.urls) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < font.minBytes || bytes.subarray(0, 4).toString('latin1') === 'wOF2') {
        throw new Error('unexpected font payload');
      }
      await writeFile(target, bytes);
      console.log(`Downloaded ${font.file} (${Math.round(bytes.length / 1024)} KB)`);
      saved = true;
      break;
    } catch (error) {
      console.warn(`Could not fetch ${font.file} from ${url}: ${error.message}`);
    }
  }
  if (!saved) failed = true;
}

if (failed) {
  console.error(
    '\nLume could not download its bundled fonts. Check your connection and run `npm run fonts` again.',
  );
  process.exit(1);
}
