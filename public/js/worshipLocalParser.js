/**
 * Client-Side Local Reference Parser for Family Worship Mode
 * Parses Korean Bible references (with verse ranges) and hymn numbers strictly
 * in-browser from user-pasted text or form inputs.
 */

import { BIBLE_BOOKS } from './data.js';
import { parseBibleReference } from './bibleLoader.js';

const BOOK_NAME_TOKENS = BIBLE_BOOKS.flatMap((b) => [b.name, b.short, ...(b.aliases || [])])
  .filter((t) => typeof t === 'string' && t.trim().length > 0)
  .sort((a, b) => b.length - a.length);

const ESCAPED_BOOKS = BOOK_NAME_TOKENS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

const SCRIPTURE_GLOBAL_RE = new RegExp(
  `(${ESCAPED_BOOKS})\\s*(\\d{1,3})\\s*(?:(?:장|편)\\s*(?:(\\d{1,3})\\s*(?:[~\\-–—]\\s*(?:\\d{1,3}\\s*[:장편]\\s*)?(\\d{1,3}))?\\s*절?)?|:\\s*(\\d{1,3})(?:\\s*[~\\-–—]\\s*(?:\\d{1,3}\\s*:\\s*)?(\\d{1,3}))?\\s*절?)`,
  'g'
);

const HYMN_GLOBAL_RE = /(?:새\s*찬송가?|통일\s*찬송가?|찬송가|찬송)\s*(?:제\s*)?(\d{1,3})\s*장?/g;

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

/**
 * Extracts unique Korean Bible references and hymn numbers (1..645) from freeform text.
 */
export function extractWorshipReferences(text) {
  const src = String(text || '');
  const scriptures = [];
  const seenScriptures = new Set();

  for (const m of src.matchAll(SCRIPTURE_GLOBAL_RE)) {
    const parsed = parseScriptureRefRange(m[0]);
    if (!parsed) continue;
    const key = `${parsed.chapterKey}:${parsed.verseStart || ''}-${parsed.verseEnd || ''}`;
    if (seenScriptures.has(key)) continue;
    seenScriptures.add(key);
    scriptures.push(parsed);
    if (scriptures.length >= 8) break;
  }

  const hymns = [];
  const seenHymns = new Set();
  for (const m of src.matchAll(HYMN_GLOBAL_RE)) {
    const n = parseInt(m[1], 10);
    if (!Number.isInteger(n) || n < 1 || n > 645 || seenHymns.has(n)) continue;
    seenHymns.add(n);
    hymns.push(n);
    if (hymns.length >= 8) break;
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
