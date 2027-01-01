/**
 * Central Application State, Domain Selectors, and Navigation Helpers
 */

import { BIBLE_BOOKS, HYMNS } from './data.js';
import {
  hasChapterKey,
  parseChapterKey,
  searchFullBible
} from './bibleLoader.js';
import { fuzzySearchItems } from './fuzzySearch.js';
import { CloudUserStore } from './cloudStore.js';
import { searchHymnCatalog } from './hymnCatalog.js';
import { syncNativeSystemBarTheme } from './runtime.js';
import { icon } from './ui/dom.js';
export {
  applyRouteToState,
  clearPersistedRoute,
  hydrateRouteFromLocation,
  parseRouteFromHash,
  serializeRouteToHash,
  syncRouteToUrl,
  syncTabWithAuth
} from './router.js';

export const BASE_TABS = [
  { id: 'bible', label: '성경', icon: 'book' },
  { id: 'search', label: '검색', icon: 'search' },
  { id: 'bookmarks', label: '북마크', icon: 'bookmark' },
  { id: 'worship', label: '예배', icon: 'scroll' },
  { id: 'hymns', label: '찬송', icon: 'music' }
];

export const HYMN_RANGES = [
  { label: '1~100', short: '1', min: 1, max: 100 },
  { label: '101~200', short: '101', min: 101, max: 200 },
  { label: '201~300', short: '201', min: 201, max: 300 },
  { label: '301~400', short: '301', min: 301, max: 400 },
  { label: '401~500', short: '401', min: 401, max: 500 },
  { label: '501~600', short: '501', min: 501, max: 600 },
  { label: '601~645', short: '601', min: 601, max: 645 }
];

const UI_PREFS_KEY = 'bible25_ui_prefs_v1';

function loadUiPrefs() {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(UI_PREFS_KEY) || '{}');
    const out = {};
    if (parsed.theme === 'light' || parsed.theme === 'dark') out.theme = parsed.theme;
    const size = Number(parsed.fontSize);
    if (Number.isInteger(size) && size >= 13 && size <= 26) out.fontSize = size;
    return out;
  } catch {
    return {};
  }
}

const savedPrefs = loadUiPrefs();

export const state = {
  tab: 'bible',
  requestedTab: 'bible',
  theme: savedPrefs.theme || 'light',
  fontSize: savedPrefs.fontSize || 17,
  authBanner: null,

  // Bible (Korean KRV default; English KJV off unless toggled)
  customChapters: {},
  activeChapterKey: 'psa:23',
  pickerBookId: 'psa',
  showBookPicker: false,
  bookTestamentFilter: 'ALL',
  showEnglish: false,
  studyTab: 'commentary',
  selectedVerse: null,

  // Search
  searchQuery: '',
  searchCategory: 'all',

  // Bookmarks
  bookmarkTag: 'ALL',
  bookmarkQuery: '',

  // Live Worship Order Link Directory
  worshipItems: [],
  worshipSources: [],
  worshipFetchedAt: '',
  worshipLoading: false,
  worshipLoaded: false,
  worshipError: '',
  worshipTopic: 'all',
  worshipDenomination: 'all',
  worshipQuery: '',

  // Integrated Family Worship Session Mode (single-screen vertical flow)
  worshipSession: {
    open: false,
    editing: false,
    activeId: null,
    draft: null,
    expandedChapters: {}
  },

  // In-App Split External Viewer (iframe for embeddable / native WebView on Android APK)
  externalViewer: {
    open: false,
    title: '',
    url: '',
    embedUrl: '',
    sourceName: '',
    domain: '',
    embeddable: true,
    nativeActive: false,
    scriptureRef: '',
    hymnNumber: null,
    scriptures: [],
    hymns: [],
    refsLoading: false
  },

  // Global Quick Bible/Hymn Companion Drawer (bottom sheet / side panel)
  companion: {
    open: false,
    mode: 'bible', // 'bible' | 'hymn'
    chapterKey: 'psa:23',
    verseStart: null,
    verseEnd: null,
    showFullChapter: false,
    hymnNumber: 305,
    hymnQuery: '',
    showInlineLinkForm: false,
    autoSyncAllowed: false
  },

  // Admin
  adminRoleFilter: 'ALL',
  adminSearchQuery: '',

  // Hymns (645 catalog + official YouTube embeds + admin overrides)
  activeHymnNumber: HYMNS[0].number,
  hymnSearchQuery: '',
  hymnFilterMode: 'all', // all | linked
  hymnRangeIdx: 0,
  showHymnLinkForm: false
};

export function createCloudStore(onChange) {
  return new CloudUserStore(onChange);
}

export function applyThemeAndFont() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.style.setProperty('--scripture-size', `${state.fontSize}px`);
  const btn = document.getElementById('btn-theme-toggle');
  if (btn) btn.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon', 15);
  syncNativeSystemBarTheme(state.theme === 'dark');
  try {
    window.localStorage?.setItem(UI_PREFS_KEY, JSON.stringify({ theme: state.theme, fontSize: state.fontSize }));
  } catch {
    // ignore storage quota errors
  }
}

export function getBook(bookId) {
  return BIBLE_BOOKS.find((b) => b.id === bookId) || BIBLE_BOOKS[0];
}

export function resolveAllowedTab(cloud, requestedTab) {
  if (!cloud?.isApprovedOrAdmin?.()) return 'approval';
  if (!requestedTab || requestedTab === 'approval' || requestedTab === 'today') return 'bible';
  if (requestedTab === 'admin' && !cloud.isAdmin()) return 'bible';
  return requestedTab;
}

export function getActiveTabs(cloud) {
  if (!cloud?.isApprovedOrAdmin?.()) {
    return [{ id: 'approval', label: '승인 요청', icon: 'shield' }];
  }
  if (!cloud.isAdmin()) return BASE_TABS;
  return [...BASE_TABS, { id: 'admin', label: '관리', icon: 'shield' }];
}

export function extractSafeHttpUrl(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function buildWorshipSearchCorpus() {
  return (state.worshipItems || []).map((item) => ({
    id: `worship:${item.id}`,
    type: 'worship',
    title: item.title,
    subtitle: `${item.sourceName} · ${item.domain} · ${item.denomination}`,
    body: `${item.sourceName} ${item.domain} ${item.denomination} ${item.publishedAt || ''}`,
    tags: [item.denomination, item.sourceName, item.domain].filter(Boolean),
    action: {
      externalUrl: item.url,
      title: item.title,
      sourceName: item.sourceName,
      domain: item.domain,
      embeddable: item.embeddable !== false
    }
  }));
}

function searchAllHymnsForUnified(query, limit = 30) {
  return searchHymnCatalog(query, { limit }).map((r) => ({
    ...r,
    item: {
      ...r.item,
      action: { tab: 'hymns', hymnNumber: r.entry.number }
    }
  }));
}

export function runUnifiedSearch(_cloud, query, category = 'all', limit = 50) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  if (category === 'bible') return searchFullBible(trimmed, { limit });
  if (category === 'hymn') return searchAllHymnsForUnified(trimmed, limit);
  if (category === 'worship') {
    return fuzzySearchItems(buildWorshipSearchCorpus(), trimmed, { category: 'worship', limit });
  }

  const bibleHits = searchFullBible(trimmed, { limit: 35 });
  const hymnHits = searchAllHymnsForUnified(trimmed, 18);
  const worshipHits = fuzzySearchItems(buildWorshipSearchCorpus(), trimmed, { category: 'worship', limit: 12 });
  return [...bibleHits, ...hymnHits, ...worshipHits]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function resolveBookmarkNavigation(b) {
  if (!b) return null;
  const refKey = String(b.refKey || '');

  if (b.type === 'hymn' || refKey.startsWith('hymn:')) {
    const numMatch = refKey.match(/^hymn:(\d+)/) || String(b.title || '').match(/(\d+)\s*장/);
    const hymnNumber = numMatch ? parseInt(numMatch[1], 10) : HYMNS[0].number;
    return { label: '찬송', action: { tab: 'hymns', hymnNumber } };
  }

  if (b.type === 'worship' || refKey.startsWith('worship:')) {
    const url = extractSafeHttpUrl(b.content);
    if (url) {
      return { label: '예배', action: b.title ? { externalUrl: url, title: b.title } : { externalUrl: url } };
    }
    return { label: '예배', action: { tab: 'worship' } };
  }

  if (b.type === 'devotional' || refKey.startsWith('dev:')) {
    const url = extractSafeHttpUrl(b.content);
    if (url) {
      return { label: '묵상', action: b.title ? { externalUrl: url, title: b.title } : { externalUrl: url } };
    }
  }

  let chapterKey = b.chapterKey || '';
  let verse = b.verse ? parseInt(b.verse, 10) : null;
  if (!chapterKey) {
    const m = refKey.match(/^([a-z0-9]+:\d+)(?::(\d+))?$/i);
    if (m) {
      chapterKey = m[1];
      if (!verse && m[2]) verse = parseInt(m[2], 10);
    }
  }
  if (chapterKey && hasChapterKey(chapterKey, state.customChapters)) {
    return { label: '성경', action: { tab: 'bible', chapterKey, verse } };
  }

  return null;
}

export function createNavigator({ render, cloud, getRouter = () => null, openExternal = null }) {
  return function navigateTo(action) {
    if (!action) return;
    if (cloud && !cloud.isApprovedOrAdmin()) {
      state.tab = 'approval';
      render();
      return;
    }
    if (action.externalUrl) {
      const safeUrl = extractSafeHttpUrl(action.externalUrl);
      if (!safeUrl) return;
      if (typeof openExternal === 'function') {
        openExternal({
          url: safeUrl,
          title: action.title || '',
          sourceName: action.sourceName || '',
          domain: action.domain || '',
          embeddable: action.embeddable,
          scriptureRef: action.scriptureRef || '',
          hymnNumber: action.hymnNumber || null
        });
      } else {
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    const nextTab = action.tab ? (cloud ? resolveAllowedTab(cloud, action.tab) : action.tab) : state.tab;
    const nextChapterKey =
      action.chapterKey && hasChapterKey(action.chapterKey, state.customChapters)
        ? action.chapterKey
        : state.activeChapterKey;

    getRouter()?.pushRoute?.(nextTab, nextChapterKey);

    if (action.tab) state.requestedTab = action.tab;
    state.tab = nextTab;
    if (action.chapterKey && hasChapterKey(action.chapterKey, state.customChapters)) {
      state.activeChapterKey = action.chapterKey;
      state.pickerBookId = parseChapterKey(action.chapterKey).bookId;
      state.selectedVerse = action.verse || null;
      state.showBookPicker = false;
    }
    if (action.hymnNumber) {
      const num = Math.max(1, Math.min(645, Number(action.hymnNumber) || 1));
      state.activeHymnNumber = num;
      state.hymnRangeIdx = Math.min(HYMN_RANGES.length - 1, Math.floor((num - 1) / 100));
      state.showHymnLinkForm = false;
    }
    if (action.worshipTopic) state.worshipTopic = action.worshipTopic;
    render();
    if (action.tab === 'bible' && action.verse) {
      requestAnimationFrame(() => {
        const verseEl = document.querySelector(`[data-verse="${action.verse}"]`);
        if (verseEl) verseEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
}
