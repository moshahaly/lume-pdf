import type { SearchIndexPage } from '../types';

const STOP_WORDS = new Set(
  `a an the and or but if then than that this these those of to in on at by for from with without into over under about as is are was were be been being am do does did doing have has had having can could should would will shall may might must it its it's they them their there here who whom whose which what when where why how i me my we our you your he she his her not no yes so very just also more most some any each every all both few many much other such only own same too s t don now up out off again further once during before after above below between through while because until against among per via`.split(
    /\s+/,
  ),
);

const MONTH =
  '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)';

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9'’-]*/g) ?? []).filter(
    (w) => w.length > 2 && !STOP_WORDS.has(w),
  );
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .split(/\n{2,}/)
    .flatMap((block) => {
      // Re-join wrapped lines so a sentence split across two lines stays whole.
      const lines = block
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      const joined: string[] = [];
      for (const line of lines) {
        const prev = joined[joined.length - 1];
        if (prev && !/[.!?:;]["'”’)]?$/.test(prev) && /^[a-z0-9(“"']/.test(line)) {
          joined[joined.length - 1] = `${prev} ${line}`;
        } else {
          joined.push(line);
        }
      }
      return joined.flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z0-9“"'(])/));
    })
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 24 && s.length <= 420 && /[a-zA-Z]/.test(s));
}

function shortList(values: string[], max: number): string {
  return values.slice(0, max).join(', ');
}

/** Puts hit lines that contain more of the question's words first. */
function rankByRelevance<T extends { text: string }>(hits: T[], question: string): T[] {
  const tokens = tokenize(question);
  if (!tokens.length) return hits;
  return hits
    .map((hit, index) => {
      const lower = hit.text.toLowerCase();
      const score = tokens.reduce(
        (sum, token) => sum + (lower.includes(token) ? (token.length >= 5 ? 2 : 1) : 0),
        0,
      );
      return { hit, index, score };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.hit);
}

function findSnippets(
  pages: SearchIndexPage[],
  tokens: string[],
  maxSnippets = 3,
): Array<{ sentence: string; page: number; score: number }> {
  if (!tokens.length) return [];
  const results: Array<{ sentence: string; page: number; score: number }> = [];
  for (const page of pages) {
    for (const sentence of splitSentences(page.text)) {
      const lower = sentence.toLowerCase();
      let score = 0;
      let hits = 0;
      for (const token of tokens) {
        if (lower.includes(token)) {
          hits += 1;
          score += token.length >= 6 ? 2.2 : 1.4;
          if (new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(sentence)) {
            score += 0.8;
          }
        }
      }
      if (!hits) continue;
      score += (hits / tokens.length) * 1.5;
      results.push({ sentence, page: page.pageNumber, score });
    }
  }
  results.sort((a, b) => b.score - a.score);
  const picked: typeof results = [];
  for (const candidate of results) {
    if (picked.length >= maxSnippets) break;
    if (picked.some((p) => p.sentence === candidate.sentence || p.page === candidate.page)) continue;
    picked.push(candidate);
  }
  return picked;
}

function summarize(pages: SearchIndexPage[], pointsOnly: boolean): { text: string; citations: number[] } {
  const freq = new Map<string, number>();
  for (const page of pages) {
    for (const word of tokenize(page.text)) freq.set(word, (freq.get(word) ?? 0) + 1);
  }

  const candidates: Array<{ sentence: string; page: number; score: number; order: number }> = [];
  let order = 0;
  for (const page of pages) {
    const sentences = splitSentences(page.text);
    const limit = page.pageNumber <= 2 ? 26 : 14;
    for (const sentence of sentences.slice(0, limit)) {
      const words = tokenize(sentence);
      if (words.length < 5) continue;
      // Table rows (dates, amounts, item codes) make poor summary sentences.
      const rawWords = sentence.split(/\s+/).filter(Boolean);
      const numericWords = rawWords.filter((word) => /\d/.test(word)).length;
      if (numericWords / rawWords.length > 0.34) continue;
      // Running headers, file names, all-caps banners, and contact lines are not key points.
      if (/\S+\.(?:pdf|docx?|xlsx?|pptx?)\b/i.test(sentence) || /@|https?:\/\//.test(sentence)) continue;
      const lettersOnly = sentence.replace(/[^A-Za-z]/g, '');
      if (lettersOnly.length > 3 && lettersOnly === lettersOnly.toUpperCase()) continue;
      const score =
        words.reduce((sum, w) => sum + Math.log(1 + (freq.get(w) ?? 1)), 0) / Math.sqrt(words.length) +
        (/\d/.test(sentence) ? 0.4 : 0);
      candidates.push({ sentence, page: page.pageNumber, score, order: order++ });
    }
  }

  if (!candidates.length) {
    return {
      text: 'This PDF has almost no text that I can read. It may be a scan. Try OCR in the Convert panel first.',
      citations: [],
    };
  }

  const count = Math.min(pages.length > 12 ? 5 : 4, candidates.length);
  const top = [...candidates].sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.order - b.order);
  const bullets = top.map((item) => `• ${item.sentence} (p. ${item.page})`).join('\n\n');
  const citations = [...new Set(top.map((item) => item.page))];

  if (pointsOnly) {
    return { text: `Key points from this ${pages.length}-page document:\n\n${bullets}`, citations };
  }
  return {
    text: `Here is a concise summary of the document:\n\n${bullets}`,
    citations,
  };
}

/**
 * On-device document assistant. It reads only the extracted page text; nothing
 * is sent to a server. It uses extractive summarization and keyword retrieval.
 */
export function answerQuestion(
  question: string,
  pages: SearchIndexPage[],
): { text: string; citations: number[] } {
  const q = question.trim();
  const lower = q.toLowerCase();

  if (!q) return { text: 'Ask a question about this PDF.', citations: [] };

  if (/^(hi|hello|hey|help)\b/.test(lower) && q.length < 32) {
    return {
      text: 'Hi. I read this PDF on your device. Ask me to summarize it, list key points, find a clause, or pull out dates and amounts.',
      citations: [],
    };
  }

  const hasText = pages.some((p) => p.text.trim().length > 20);
  if (!hasText) {
    return {
      text: 'I cannot find readable text in this PDF yet. It may be a scan. Open the Convert panel and run OCR, then ask again.',
      citations: [],
    };
  }

  if (/how many pages|page count|number of pages/.test(lower)) {
    return { text: `This document has ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}.`, citations: [] };
  }

  if (/summar|overview|tl;?dr|what.*(about|main idea)|main idea|gist/.test(lower)) {
    return summarize(pages, false);
  }

  if (/key points|main points|takeaways|highlights|bullet|important points/.test(lower)) {
    return summarize(pages, true);
  }

  if (/\b(date|dates|deadline|deadlines|due|when)\b/.test(lower)) {
    const dateRegex = new RegExp(
      `\\b(?:${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}|within\\s+\\d+\\s+(?:business\\s+|calendar\\s+)?days|net\\s+\\d+)\\b`,
      'i',
    );
    const hits: Array<{ text: string; page: number }> = [];
    for (const page of pages) {
      for (const line of page.text.split('\n')) {
        // Extraction can join two wrapped lines; split them at sentence boundaries first.
        const segments = line
          .replace(/\s+/g, ' ')
          .trim()
          .split(/(?<=[.!?])\s+(?=[A-Z])/)
          .map((part) => part.trim());
        for (const clean of segments) {
          if (clean.length > 8 && clean.length < 260 && dateRegex.test(clean)) {
            if (!hits.some((h) => h.text === clean)) hits.push({ text: clean, page: page.pageNumber });
          }
        }
      }
    }
    if (hits.length) {
      const shown = rankByRelevance(hits, lower).slice(0, 5);
      return {
        text: `Dates I found:\n\n${shown.map((h) => `• ${h.text} (p. ${h.page})`).join('\n\n')}`,
        citations: [...new Set(shown.map((h) => h.page))],
      };
    }
  }

  if (/\b(amount|amounts|cost|costs|fee|fees|price|pricing|payment|payments|total|budget|invoice|salary|rate)\b|\$/.test(lower)) {
    const moneyRegex = /(?:[$€£¥]\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|CAD|AUD|dollars?)\b)/i;
    const hits: Array<{ text: string; page: number }> = [];
    for (const page of pages) {
      for (const line of page.text.split('\n')) {
        const clean = line.replace(/\s+/g, ' ').trim();
        if (clean.length > 2 && clean.length < 240 && moneyRegex.test(clean)) {
          if (!hits.some((h) => h.text === clean)) hits.push({ text: clean, page: page.pageNumber });
        }
      }
    }
    if (hits.length) {
      const shown = rankByRelevance(hits, lower).slice(0, 5);
      return {
        text: `Amounts I found:\n\n${shown.map((h) => `• ${h.text} (p. ${h.page})`).join('\n\n')}`,
        citations: [...new Set(shown.map((h) => h.page))],
      };
    }
  }

  // Detect quoted phrases or search commands.
  const quoted = q.match(/["“]([^"”]{2,})["”]/);
  if (quoted) {
    const phrase = quoted[1].toLowerCase();
    const hits: Array<{ text: string; page: number }> = [];
    for (const page of pages) {
      for (const sentence of splitSentences(page.text)) {
        if (sentence.toLowerCase().includes(phrase) && !hits.some((h) => h.text === sentence)) {
          hits.push({ text: sentence, page: page.pageNumber });
        }
      }
      if (!hits.some((h) => h.page === page.pageNumber) && page.text.toLowerCase().includes(phrase)) {
        const idx = page.text.toLowerCase().indexOf(phrase);
        hits.push({
          text: page.text.slice(Math.max(0, idx - 90), idx + phrase.length + 130).replace(/\s+/g, ' ').trim(),
          page: page.pageNumber,
        });
      }
    }
    if (hits.length) {
      const shown = hits.slice(0, 3);
      return {
        text: `I found "${quoted[1]}" in ${hits.length} ${hits.length === 1 ? 'place' : 'pages'}:\n\n${shown.map((h) => `• ${h.text} (p. ${h.page})`).join('\n\n')}`,
        citations: [...new Set(shown.map((h) => h.page))],
      };
    }
    return {
      text: `I could not find "${quoted[1]}" in the readable text. Check the spelling, or try a shorter phrase.`,
      citations: [],
    };
  }

  const tokens = tokenize(q.replace(/^(find|search|locate|show me|tell me about|what does .* say about|where is|where does .* mention)\s+/i, ''));
  const snippets = findSnippets(pages, tokens, 3);
  if (snippets.length) {
    return {
      text: `Here is what I found${tokens.length ? ` about ${shortList(tokens, 3)}` : ''}:\n\n${snippets.map((s) => `• ${s.sentence} (p. ${s.page})`).join('\n\n')}`,
      citations: [...new Set(snippets.map((s) => s.page))],
    };
  }

  // Fall back to individual keywords, then say clearly that nothing matched.
  const fallback = findSnippets(pages, tokens.filter((t) => t.length >= 4), 2);
  if (fallback.length) {
    return {
      text: `I did not find an exact match for the whole question. These passages look related:\n\n${fallback.map((s) => `• ${s.sentence} (p. ${s.page})`).join('\n\n')}`,
      citations: [...new Set(fallback.map((s) => s.page))],
    };
  }

  return {
    text: 'I could not find that in the readable text of this PDF. Try different words, a name, a number, or put an exact phrase in quotes. I only answer from this document, on your device.',
    citations: [],
  };
}
