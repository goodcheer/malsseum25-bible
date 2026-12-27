/**
 * Bookmark, Highlight & Meditation Note Manager (localStorage backed)
 * Also provides shared owner-agnostic export/import serialization helpers.
 */

import { buildOfficialHymnChannelSearchUrl, getHymnEntry } from './hymnCatalog.js';

const STORAGE_KEY = 'bible25_unified_bookmarks_v1';
const HIGHLIGHT_KEY = 'bible25_unified_highlights_v1';

export const DEFAULT_TAGS = ['위로', '감사', '기도', '암송', '추모', '설교'];

export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: '노랑', hex: '#fef08a', darkHex: 'rgba(250, 204, 21, 0.28)' },
  { id: 'sky', label: '하늘', hex: '#bae6fd', darkHex: 'rgba(56, 189, 248, 0.26)' },
  { id: 'mint', label: '연두', hex: '#bbf7d0', darkHex: 'rgba(74, 222, 128, 0.25)' },
  { id: 'rose', label: '분홍', hex: '#fecdd3', darkHex: 'rgba(251, 113, 133, 0.26)' },
  { id: 'amber', label: '주황', hex: '#fed7aa', darkHex: 'rgba(251, 146, 60, 0.26)' }
];

const VALID_COLOR_IDS = new Set(HIGHLIGHT_COLORS.map((c) => c.id));
const VALID_BOOKMARK_TYPES = new Set(['bible', 'devotional', 'hymn', 'dictionary', 'worship']);

function resolveHymnMeta(bookmark) {
  const refKey = String(bookmark?.refKey || '').trim();
  if (bookmark?.type !== 'hymn' && !refKey.startsWith('hymn:')) return null;
  const num = Number(
    bookmark?.hymnNumber ||
      refKey.match(/^hymn:(\d+)/)?.[1] ||
      String(bookmark?.title || '').match(/(\d+)\s*장/)?.[1]
  );
  if (!Number.isInteger(num) || num < 1 || num > 645) return null;
  const catalogEntry = getHymnEntry(num);
  const rawTitle = String(bookmark?.title || '').replace(/^새?찬송가\s*\d+장\s*[.—-]\s*/, '').trim();
  const isGenericTitle = catalogEntry?.title === `새찬송가 ${num}장`;
  const title = !isGenericTitle && catalogEntry?.title ? catalogEntry.title : rawTitle || catalogEntry?.title || '';
  return {
    number: num,
    title,
    builtIn: catalogEntry?.builtIn || null
  };
}

/**
 * Serializes a bookmark into a portable, owner-agnostic backup object:
 * - Never includes internal `ownerId` or Firestore document `id` (prevents cross-user contamination).
 * - Adds official Korea Hymnal Society YouTube redirect URL (`youtubeUrl`) for hymn bookmarks.
 * - Omits read-only static `content` for hymn bookmarks (rehydrated automatically on import).
 */
export function serializeBookmarkForExport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const refKey = String(raw.refKey || '').trim().slice(0, 90);
  const title = String(raw.title || '').trim().slice(0, 200);
  if (!refKey || !title) return null;

  const hymnMeta = resolveHymnMeta(raw);
  const type = VALID_BOOKMARK_TYPES.has(raw.type) ? raw.type : hymnMeta ? 'hymn' : 'bible';
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean))].slice(0, 10)
    : [];
  const color = VALID_COLOR_IDS.has(raw.color) ? raw.color : 'yellow';

  const out = {
    refKey,
    type,
    title
  };

  if (raw.chapterKey) out.chapterKey = String(raw.chapterKey).slice(0, 32);
  const parsedVerse = Number.isFinite(Number(raw.verse)) ? Math.trunc(Number(raw.verse)) : null;
  if (parsedVerse && parsedVerse >= 1 && parsedVerse <= 200) out.verse = parsedVerse;

  if (type === 'hymn') {
    if (hymnMeta) {
      out.youtubeUrl = buildOfficialHymnChannelSearchUrl(hymnMeta);
    }
  } else if (raw.content !== undefined && raw.content !== null) {
    out.content = String(raw.content).trim().slice(0, 2000);
  }

  out.tags = tags;
  out.note = String(raw.note || '').trim().slice(0, 2000);
  out.color = color;
  if (raw.createdAt) out.createdAt = String(raw.createdAt).slice(0, 64);
  if (raw.updatedAt) out.updatedAt = String(raw.updatedAt).slice(0, 64);

  return out;
}

/**
 * Sanitizes an imported bookmark record:
 * - Strictly strips `ownerId`, internal `id`, and export-only `youtubeUrl`.
 * - Rehydrates `content` for hymn bookmarks when omitted from export.
 */
export function sanitizeImportedBookmark(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const refKey = String(raw.refKey || '').trim().slice(0, 90);
  const title = String(raw.title || '').trim().slice(0, 200);
  if (!refKey || !title) return null;

  const hymnMeta = resolveHymnMeta(raw);
  const type = VALID_BOOKMARK_TYPES.has(raw.type) ? raw.type : hymnMeta ? 'hymn' : 'bible';
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean))].slice(0, 10)
    : ['위로'];
  const color = VALID_COLOR_IDS.has(raw.color) ? raw.color : 'yellow';

  let content = String(raw.content || '').trim().slice(0, 2000);
  if (!content && type === 'hymn') {
    content = hymnMeta
      ? hymnMeta.builtIn?.lyrics?.[0] || `${hymnMeta.number}장 ${hymnMeta.title}`.trim()
      : title;
  }

  const clean = {
    refKey,
    type,
    title,
    content: String(content || '').slice(0, 2000),
    tags,
    note: String(raw.note || '').trim().slice(0, 2000),
    color
  };

  if (raw.chapterKey) clean.chapterKey = String(raw.chapterKey).slice(0, 32);
  const parsedVerse = Number.isFinite(Number(raw.verse)) ? Math.trunc(Number(raw.verse)) : null;
  if (parsedVerse && parsedVerse >= 1 && parsedVerse <= 200) clean.verse = parsedVerse;
  if (raw.createdAt) clean.createdAt = String(raw.createdAt).slice(0, 64);
  if (raw.updatedAt) clean.updatedAt = String(raw.updatedAt).slice(0, 64);

  return clean;
}

export function exportBookmarksPayload(bookmarks = [], highlights = {}) {
  const safeBookmarks = (Array.isArray(bookmarks) ? bookmarks : [])
    .map(serializeBookmarkForExport)
    .filter(Boolean);
  const safeHighlights = {};
  if (highlights && typeof highlights === 'object') {
    for (const [refKey, color] of Object.entries(highlights)) {
      if (refKey && VALID_COLOR_IDS.has(color)) {
        safeHighlights[String(refKey).slice(0, 90)] = color;
      }
    }
  }
  return JSON.stringify(
    {
      bookmarks: safeBookmarks,
      highlights: safeHighlights
    },
    null,
    2
  );
}

export class BookmarkStore {
  constructor(storage = null) {
    this.storage = storage || (typeof window !== 'undefined' ? window.localStorage : null);
    this.bookmarks = this._load(STORAGE_KEY, [
      {
        id: 'bm-psa-23-1',
        type: 'bible',
        refKey: 'psa:23:1',
        chapterKey: 'psa:23',
        verse: 1,
        title: '시편 23:1',
        content: '여호와는 나의 목자시니 내가 부족함이 없으리로다',
        tags: ['위로', '암송'],
        note: '하루를 시작하며 마음 깊이 새기는 말씀',
        color: 'yellow',
        createdAt: '2026-12-25T09:00:00Z'
      },
      {
        id: 'bm-jhn-3-16',
        type: 'bible',
        refKey: 'jhn:3:16',
        chapterKey: 'jhn:3',
        verse: 16,
        title: '요한복음 3:16',
        content: '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다 멸망치 않고 영생을 얻게 하려 하심이니라',
        tags: ['감사', '암송'],
        note: '복음의 핵심 요약 말씀',
        color: 'sky',
        createdAt: '2026-12-25T10:00:00Z'
      }
    ]);
    this.highlights = this._load(HIGHLIGHT_KEY, {
      'psa:23:1': 'yellow',
      'jhn:3:16': 'sky'
    });
  }

  _load(key, fallback) {
    if (!this.storage) return JSON.parse(JSON.stringify(fallback));
    try {
      const raw = this.storage.getItem(key);
      return raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(fallback));
    } catch {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  _save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.bookmarks));
      this.storage.setItem(HIGHLIGHT_KEY, JSON.stringify(this.highlights));
    } catch {
      // ignore storage quota errors
    }
  }

  list() {
    return [...this.bookmarks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  isBookmarked(refKey) {
    return this.bookmarks.some((b) => b.refKey === refKey);
  }

  getByRefKey(refKey) {
    return this.bookmarks.find((b) => b.refKey === refKey) || null;
  }

  addOrUpdate(entry) {
    const existingIdx = this.bookmarks.findIndex((b) => b.refKey === entry.refKey);
    const now = new Date().toISOString();
    if (existingIdx !== -1) {
      this.bookmarks[existingIdx] = {
        ...this.bookmarks[existingIdx],
        ...entry,
        updatedAt: now
      };
    } else {
      this.bookmarks.unshift({
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tags: entry.tags || ['위로'],
        note: entry.note || '',
        color: entry.color || 'yellow',
        createdAt: now,
        ...entry
      });
    }
    if (entry.type === 'bible' && entry.color) {
      this.highlights[entry.refKey] = entry.color;
    }
    this._save();
    return this.getByRefKey(entry.refKey);
  }

  toggle(entry) {
    if (this.isBookmarked(entry.refKey)) {
      this.removeByRefKey(entry.refKey);
      return false;
    }
    this.addOrUpdate(entry);
    return true;
  }

  removeByRefKey(refKey) {
    this.bookmarks = this.bookmarks.filter((b) => b.refKey !== refKey);
    this._save();
  }

  setHighlight(refKey, colorId) {
    if (!colorId) {
      delete this.highlights[refKey];
    } else {
      this.highlights[refKey] = colorId;
    }
    const bm = this.getByRefKey(refKey);
    if (bm && colorId) bm.color = colorId;
    this._save();
  }

  getHighlight(refKey) {
    return this.highlights[refKey] || null;
  }

  allTags() {
    const set = new Set(DEFAULT_TAGS);
    for (const b of this.bookmarks) {
      for (const t of b.tags || []) set.add(t);
    }
    return Array.from(set);
  }

  exportJSON() {
    return exportBookmarksPayload(this.bookmarks, this.highlights);
  }

  importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    const now = new Date().toISOString();
    if (Array.isArray(parsed.bookmarks)) {
      this.bookmarks = parsed.bookmarks
        .map(sanitizeImportedBookmark)
        .filter(Boolean)
        .map((clean, idx) => ({
          id: `bm-${Date.now()}-${idx}`,
          createdAt: clean.createdAt || now,
          ...clean
        }));
    }
    if (parsed.highlights && typeof parsed.highlights === 'object') {
      const nextHighlights = {};
      for (const [refKey, color] of Object.entries(parsed.highlights)) {
        if (refKey && VALID_COLOR_IDS.has(color)) {
          nextHighlights[String(refKey).slice(0, 90)] = color;
        }
      }
      this.highlights = nextHighlights;
    }
    this._save();
    return this.bookmarks.length;
  }
}
