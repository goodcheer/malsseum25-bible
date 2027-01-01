/**
 * Shared Reference Parser for Family Worship Mode & External Worship Metadata
 * Parses Korean Bible references (with verse ranges) and hymn numbers (1..645)
 * from text or form inputs without retaining or returning prose.
 */

import { BIBLE_BOOKS } from './data.js';
import { parseBibleReference } from './bibleLoader.js';

const BOOK_NAME_TOKENS = BIBLE_BOOKS.flatMap((b) => [b.name, b.abbr, ...(b.aliases || [])])
  .filter((t) => typeof t === 'string' && t.trim().length > 0)
  .sort((a, b) => b.length - a.length);

const ESCAPED_BOOKS = BOOK_NAME_TOKENS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

const SCRIPTURE_GLOBAL_RE = new RegExp(
  `(?<![가-힣])(${ESCAPED_BOOKS})\\s*(\\d{1,3})\\s*(?:(?:장|편)\\s*(?:(\\d{1,3})\\s*(?:[~\\-–—]\\s*(?:\\d{1,3}\\s*[:장편]\\s*)?(\\d{1,3}))?\\s*절?)?|:\\s*(\\d{1,3})(?:\\s*[~\\-–—]\\s*(?:\\d{1,3}\\s*:\\s*)?(\\d{1,3}))?\\s*절?)`,
  'g'
);

// Matches:
// - "찬송: 108장", "찬송가 559장", "새찬송가 143장", "찬송 305, 559장"
// - "찬송 : ‘예수가 우리를 부르는 소리’ 528장(통318)" (title between label and number)
const HYMN_CONTEXT_RE =
  /(?:새\s*찬송가?|찬송가|찬송|찬양)\s*(?:[:：·\-–—]\s*)?(?:(?:제\s*)?(\d{1,3})\s*장?(?:\s*(?:,|\/|·|및)\s*(?:제\s*)?(\d{1,3})\s*장?)?|['"‘’“”「」『』\[\]가-힣\s,!?.]{1,36}?(?:제\s*)?(\d{1,3})\s*장)/g;

const LABELED_SCRIPTURE_SEGMENT_RE =
  /(?:성경\s*봉독|성경\s*말씀|말씀\s*봉독|오늘의\s*말씀|본문\s*말씀|성경|본문|말씀)\s*[:：·\-–—]?\s*[^\n]{0,80}/g;

const LABELED_HYMN_SEGMENT_RE =
  /(?:시작\s*찬송|결단\s*찬송|마침\s*찬송|경배\s*찬송|찬송가|새\s*찬송가?|찬송)\s*[:：·\-–—]?\s*[^\n]{0,60}/g;

/**
 * Parses a single Korean Bible reference string including optional verse range.
 * Example: "요한복음 1:1~14" -> { bookId: 'jhn', bookName: '요한복음', chapter: 1, chapterKey: 'jhn:1', verseStart: 1, verseEnd: 14, label: '요한복음 1:1~14' }
 */
export function parseScriptureRefRange(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;

  const baseInput = text.replace(
    /([:장편]\s*\d{1,3})\s*[~\-–—]\s*(?:\d{1,3}\s*[:장편]\s*)?\d{1,3}(\s*절)?/,
    '$1$2'
  );
  const base = parseBibleReference(baseInput);
  if (!base || !base.book) return null;

  const book = base.book;
  const chapter = base.chapter;
  let verseStart = base.verse || null;
  let verseEnd = null;

  const rangeMatch =
    text.match(/:\s*(\d{1,3})\s*[~\-–—]\s*(?:\d{1,3}\s*:\s*)?(\d{1,3})/) ||
    text.match(/[장편]\s*(\d{1,3})\s*[~\-–—]\s*(\d{1,3})\s*절?/);
  if (rangeMatch) {
    const s = parseInt(rangeMatch[1], 10);
    const e = parseInt(rangeMatch[2], 10);
    if (Number.isInteger(s) && s >= 1) verseStart = s;
    if (Number.isInteger(e) && e >= (verseStart || 1)) verseEnd = e;
  } else if (verseStart) {
    verseEnd = verseStart;
  }

  const unit = book.id === 'psa' ? '편' : '장';
  const label = verseStart
    ? verseEnd && verseEnd !== verseStart
      ? `${book.name} ${chapter}:${verseStart}~${verseEnd}`
      : `${book.name} ${chapter}:${verseStart}`
    : `${book.name} ${chapter}${unit}`;

  return {
    bookId: book.id,
    bookName: book.name,
    chapter,
    chapterKey: `${book.id}:${chapter}`,
    verseStart,
    verseEnd,
    label
  };
}

function stripUnifiedHymnParentheticals(text) {
  return String(text || '').replace(/\(\s*(?:통일?|구)\s*(?:찬송가?)?\s*\d{1,3}\s*장?\s*\)/g, ' ');
}

function collectScriptures(src, out, seen, max = 8) {
  for (const m of src.matchAll(SCRIPTURE_GLOBAL_RE)) {
    const parsed = parseScriptureRefRange(m[0]);
    if (!parsed) continue;
    const key = `${parsed.chapterKey}:${parsed.verseStart || ''}-${parsed.verseEnd || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(parsed);
    if (out.length >= max) break;
  }
}

function collectHymns(src, out, seen, max = 8) {
  const cleaned = stripUnifiedHymnParentheticals(src);
  for (const m of cleaned.matchAll(HYMN_CONTEXT_RE)) {
    // Skip explicit "통일찬송가 N장" / "구찬송가 N장" mentions
    const prefix = cleaned.slice(Math.max(0, (m.index || 0) - 4), m.index || 0);
    if (/(?:통일|통|구)\s*$/.test(prefix)) continue;

    for (const rawNum of [m[1], m[2], m[3]]) {
      if (!rawNum) continue;
      const n = parseInt(rawNum, 10);
      if (!Number.isInteger(n) || n < 1 || n > 645 || seen.has(n)) continue;
      seen.add(n);
      out.push(n);
      if (out.length >= max) return;
    }
  }
}

/**
 * Extracts unique Korean Bible references and hymn numbers (1..645) from freeform text.
 * Prioritizes explicitly labeled worship headers ("본문:", "성경봉독:", "찬송:") first.
 */
export function extractWorshipReferences(text) {
  const src = String(text || '');
  const scriptures = [];
  const seenScriptures = new Set();

  for (const seg of src.matchAll(LABELED_SCRIPTURE_SEGMENT_RE)) {
    collectScriptures(seg[0], scriptures, seenScriptures, 8);
    if (scriptures.length >= 8) break;
  }
  if (scriptures.length < 8) {
    collectScriptures(src, scriptures, seenScriptures, 8);
  }

  const hymns = [];
  const seenHymns = new Set();
  for (const seg of src.matchAll(LABELED_HYMN_SEGMENT_RE)) {
    collectHymns(seg[0], hymns, seenHymns, 8);
    if (hymns.length >= 8) break;
  }
  if (hymns.length < 8) {
    collectHymns(src, hymns, seenHymns, 8);
  }

  return { scriptures, hymns };
}

/**
 * Parses comma/newline separated scripture reference input into normalized labels (max 5).
 */
export function parseScriptureListInput(raw) {
  const parts = String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = [];
  const seen = new Set();
  for (const p of parts) {
    const parsed = parseScriptureRefRange(p);
    const label = parsed ? parsed.label : p.slice(0, 60);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
    if (out.length >= 5) break;
  }
  return out;
}

/**
 * Parses comma/space separated hymn numbers (e.g. "305, 559장") into unique integers 1..645 (max 6).
 */
export function parseHymnListInput(raw) {
  const nums = [...String(raw || '').matchAll(/\d{1,3}/g)]
    .map((m) => parseInt(m[0], 10))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 645);
  return [...new Set(nums)].slice(0, 6);
}
