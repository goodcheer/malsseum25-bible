/**
 * Hybrid 1~645 Korean Hymnal (21세기 새찬송가) Catalog & YouTube Link Helpers
 *
 * Copyright & Legal Notice:
 * - public/data/hymns-index.json stores ONLY factual bibliographic metadata
 *   (new hymnal number 1..645, title, unified hymnal number, section category).
 * - Copyrighted Korean lyrics and copyrighted sheet music are NOT embedded.
 * - All 645 hymns support official Korea Hymnal Society YouTube redirects and admin-curated YouTube embeds.
 */

import { HYMNS } from './data.js';
import { fuzzySearchItems } from './fuzzySearch.js';

export const OFFICIAL_HYMN_KOREA_URL = 'https://hymnkorea.org/48';
export const OFFICIAL_HYMN_CHANNEL_NAME = '(재)한국찬송가공회';
export const OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID = 'UCqkzDEVDiAoSgUP6Hkqyc3A';
export const OFFICIAL_HYMN_YOUTUBE_CHANNEL_URL = `https://www.youtube.com/channel/${OFFICIAL_HYMN_YOUTUBE_CHANNEL_ID}`;
export const TOTAL_HYMNS = 645;

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

const BUILT_IN_HYMN_MAP = new Map(HYMNS.map((h) => [Number(h.number), h]));

let catalogEntries = buildFallbackEntries();
let catalogByNumber = new Map(catalogEntries.map((e) => [e.number, e]));
let catalogStatus = 'fallback'; // 'fallback' | 'loading' | 'loaded' | 'error'
let catalogPromise = null;
let searchItemsCache = null;

function buildFallbackEntries() {
  return HYMNS.map((h) => ({
    number: Number(h.number),
    title: h.title,
    oldNumber: null,
    category: h.category || '찬송가',
    officialVideoId: null,
    builtIn: h
  })).sort((a, b) => a.number - b.number);
}

function hydrateEntries(rawList) {
  const list = [];
  for (const row of rawList) {
    const n = Number(row?.n ?? row?.number);
    const t = String(row?.t ?? row?.title ?? '').trim();
    if (!Number.isInteger(n) || n < 1 || n > TOTAL_HYMNS || !t) continue;
    const rawOld = row?.o ?? row?.oldNumber;
    const o = Number.isInteger(Number(rawOld)) && Number(rawOld) > 0 ? Number(rawOld) : null;
    const rawVideo = String(row?.v ?? row?.officialVideoId ?? '').trim();
    const v = YOUTUBE_ID_RE.test(rawVideo) ? rawVideo : null;
    const builtIn = BUILT_IN_HYMN_MAP.get(n) || null;
    const c = String(row?.c ?? row?.category ?? builtIn?.category ?? '찬송가').trim();
    list.push({
      number: n,
      title: t,
      oldNumber: o,
      category: c,
      officialVideoId: v,
      builtIn
    });
  }
  list.sort((a, b) => a.number - b.number);
  catalogEntries = list;
  catalogByNumber = new Map(list.map((e) => [e.number, e]));
  searchItemsCache = null;
  catalogStatus = 'loaded';
  return catalogEntries;
}

export function setHymnIndexData(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return catalogEntries;
  return hydrateEntries(rawList);
}

export function getHymnIndexStatus() {
  return {
    status: catalogStatus,
    count: catalogEntries.length,
    isComplete: catalogEntries.length === TOTAL_HYMNS
  };
}

export async function ensureHymnIndexLoaded(onLoaded) {
  if (catalogStatus === 'loaded') {
    onLoaded?.(catalogEntries);
    return catalogEntries;
  }
  if (!catalogPromise) {
    catalogStatus = 'loading';
    catalogPromise = fetch('/data/hymns-index.json?v=27')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const loaded = hydrateEntries(json);
        onLoaded?.(loaded);
        return loaded;
      })
      .catch((err) => {
        catalogStatus = 'error';
        catalogPromise = null;
        console.warn('[hymnCatalog] Failed to load hymns-index.json:', err);
        return catalogEntries;
      });
  } else if (onLoaded) {
    catalogPromise.then((loaded) => onLoaded(loaded));
  }
  return catalogPromise;
}

export function getAllHymnEntries() {
  return catalogEntries;
}

export function getHymnEntry(num) {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > TOTAL_HYMNS) return null;
  const found = catalogByNumber.get(n);
  if (found) return found;
  const builtIn = BUILT_IN_HYMN_MAP.get(n) || null;
  return {
    number: n,
    title: builtIn?.title || `새찬송가 ${n}장`,
    oldNumber: null,
    category: builtIn?.category || '찬송가',
    officialVideoId: null,
    builtIn
  };
}

function getSearchItems() {
  if (searchItemsCache) return searchItemsCache;
  searchItemsCache = catalogEntries.map((entry) => {
    const oldLabel = entry.oldNumber ? `통일${entry.oldNumber} 구${entry.oldNumber}` : '';
    return {
      id: `hymn:${entry.number}`,
      type: 'hymn',
      number: entry.number,
      oldNumber: entry.oldNumber,
      title: `새찬송가 ${entry.number}장. ${entry.title}`,
      subtitle: `${entry.category}${entry.oldNumber ? ` · 통일 ${entry.oldNumber}장` : ''}`,
      body: `${entry.title} ${entry.category} ${oldLabel}`.trim(),
      tags: [
        `${entry.number}장`,
        String(entry.number),
        entry.category,
        ...(entry.oldNumber ? [`통일${entry.oldNumber}`, `${entry.oldNumber}장`] : [])
      ],
      entry
    };
  });
  return searchItemsCache;
}

/**
 * Searches all 1~645 hymns by (lyrics search intentionally unsupported):
 * - Exact new hymnal number ("305", "305장", "새찬송가 305")
 * - Unified hymnal number ("통일405", "통일 405장", "구 405", or secondary numeric match)
 * - Korean title / chosung / Jamo typo-tolerant fuzzy search
 */
export function searchHymnCatalog(query, options = {}) {
  const { limit = 60 } = options;
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const directResults = [];
  const seen = new Set();

  const pushDirect = (entry, score, matchField, matchReason, matchedTerms = []) => {
    if (!entry || seen.has(entry.number)) return;
    seen.add(entry.number);
    directResults.push({
      item: {
        id: `hymn:${entry.number}`,
        type: 'hymn',
        number: entry.number,
        oldNumber: entry.oldNumber,
        title: `새찬송가 ${entry.number}장. ${entry.title}`,
        subtitle: `${entry.category}${entry.oldNumber ? ` · 통일 ${entry.oldNumber}장` : ''}`,
        body: `${entry.title} (${entry.category})`,
        entry
      },
      entry,
      score,
      percent: Math.round(score * 100),
      matchField,
      matchReason,
      matchedTerms
    });
  };

  // 1) Explicit unified hymnal number: "통일 405", "통일405장", "구찬송가 405", "구405"
  const oldMatch = trimmed.match(/^(?:통일|구|구찬송가|통일찬송가)\s*(\d{1,3})\s*장?$/);
  if (oldMatch) {
    const oldNum = Number(oldMatch[1]);
    for (const entry of catalogEntries) {
      if (entry.oldNumber === oldNum) {
        pushDirect(entry, 1.0, '통일찬송가 장수', `통일 ${oldNum}장 정확 일치`, [String(oldNum)]);
      }
    }
    return directResults.slice(0, limit);
  }

  // 2) Pure number or "새찬송가 N장" / "찬송가 N장" / "N장"
  const numMatch = trimmed.match(/^(?:새찬송가|찬송가|새)?\s*(\d{1,3})\s*장?$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    const exactNew = catalogByNumber.get(num);
    if (exactNew) {
      pushDirect(exactNew, 1.0, '새찬송가 장수', `${num}장 정확 일치`, [String(num)]);
    }
    for (const entry of catalogEntries) {
      if (entry.oldNumber === num) {
        pushDirect(entry, 0.94, '통일찬송가 장수', `통일 ${num}장 일치`, [String(num)]);
      }
    }
    // Also include prefix number matches (e.g. "30" -> 301..309) when < limit
    const numStr = String(num);
    if (numStr.length <= 2) {
      for (const entry of catalogEntries) {
        if (String(entry.number).startsWith(numStr)) {
          pushDirect(entry, 0.72, '장수 시작 일치', `${numStr}번대 찬송가`, [numStr]);
        }
      }
    }
    return directResults.slice(0, limit);
  }

  // 3) Korean / English fuzzy search across all 645 entries
  const fuzzyHits = fuzzySearchItems(getSearchItems(), trimmed, {
    category: 'hymn',
    limit,
    minScore: 0.45
  });

  return fuzzyHits.map((r) => ({
    ...r,
    entry: r.item.entry
  }));
}

/* ==================== YOUTUBE VALIDATION & REDIRECT HELPERS ==================== */

export function isValidYoutubeId(val) {
  return typeof val === 'string' && YOUTUBE_ID_RE.test(val.trim());
}

/**
 * Strictly extracts a valid 11-character YouTube video ID from a URL or bare ID.
 * Returns null for any non-YouTube URL, malformed string, or potential XSS payload.
 */
export function extractYoutubeVideoId(raw) {
  const input = String(raw || '').trim();
  if (!input) return null;
  if (YOUTUBE_ID_RE.test(input)) return input;

  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) return null;

  let candidate = null;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const seg = url.pathname.replace(/^\/+/, '').split('/')[0];
    candidate = seg || null;
  } else {
    const vParam = url.searchParams.get('v');
    if (vParam) {
      candidate = vParam;
    } else {
      const parts = url.pathname.replace(/^\/+/, '').split('/');
      if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
        candidate = parts[1];
      }
    }
  }

  return candidate && YOUTUBE_ID_RE.test(candidate) ? candidate : null;
}

export function buildYoutubeEmbedUrl(videoId) {
  const clean = extractYoutubeVideoId(videoId);
  if (!clean) return null;
  return `https://www.youtube-nocookie.com/embed/${clean}?rel=0`;
}

export function buildYoutubeWatchUrl(videoId) {
  const clean = extractYoutubeVideoId(videoId);
  if (!clean) return null;
  return `https://www.youtube.com/watch?v=${clean}`;
}

export function buildYoutubeSearchUrl(hymn, mode = 'sheet_piano') {
  const number = Number(hymn?.number || 1);
  const title = String(hymn?.title || '').trim();
  let query;
  if (mode === 'piano_mr') {
    query = `새찬송가 ${number}장 ${title} 피아노 반주 MR`;
  } else if (mode === 'lyrics_worship') {
    query = `새찬송가 ${number}장 ${title} 찬양 가사`;
  } else {
    query = `새찬송가 ${number}장 ${title} 악보 피아노 반주`;
  }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}

export function buildOfficialHymnChannelSearchUrl(hymn) {
  const number = Number(hymn?.number || 1);
  const title = String(hymn?.title || '').trim();
  const query = `${number}장 ${title}`.trim();
  return `${OFFICIAL_HYMN_YOUTUBE_CHANNEL_URL}/search?query=${encodeURIComponent(query)}`;
}

/**
 * Resolves the active embeddable YouTube video for a hymn:
 * 1) Admin-curated Firestore override (`customLink`) when present & valid
 * 2) Official `(재)한국찬송가공회` YouTube channel video ID from hymns-index.json
 */
export function resolveHymnVideo(entry, customLink = null) {
  const customId = customLink ? extractYoutubeVideoId(customLink.youtubeId) : null;
  if (customId) {
    return {
      youtubeId: customId,
      embedUrl: buildYoutubeEmbedUrl(customId),
      watchUrl: buildYoutubeWatchUrl(customId),
      channelName: String(customLink.channelName || '').trim() || '연결된 영상',
      videoTitle: String(customLink.videoTitle || '').trim(),
      source: 'custom'
    };
  }
  const officialId = entry ? extractYoutubeVideoId(entry.officialVideoId) : null;
  if (officialId) {
    return {
      youtubeId: officialId,
      embedUrl: buildYoutubeEmbedUrl(officialId),
      watchUrl: buildYoutubeWatchUrl(officialId),
      channelName: OFFICIAL_HYMN_CHANNEL_NAME,
      videoTitle: `[찬송가 ${entry.number}장] ${entry.title}`,
      source: 'official'
    };
  }
  return null;
}
