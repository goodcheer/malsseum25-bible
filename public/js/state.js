/**
 * Central Application State, Domain Selectors, and Navigation Helpers
 */

import { BIBLE_BOOKS, HYMNS, INITIAL_WORSHIP_ORDERS } from './data.js';
import {
  hasChapterKey,
  parseChapterKey,
  searchFullBible
} from './bibleLoader.js';
import { fuzzySearchItems } from './fuzzySearch.js';
import { CloudUserStore } from './cloudStore.js';
import { AudioEngine } from './audioPlayer.js';
import { searchHymnCatalog } from './hymnCatalog.js';
import { icon } from './ui/dom.js';

export const BASE_TABS = [
  { id: 'today', label: '오늘', icon: 'sun' },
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

export const audio = new AudioEngine();

export const state = {
  tab: 'today',
  theme: 'light',
  fontSize: 17,
  devotionalIdx: 0,
  authBanner: null,

  // Bible
  customChapters: {},
  activeChapterKey: 'psa:23',
  pickerBookId: 'psa',
  showBookPicker: false,
  bookTestamentFilter: 'ALL',
  showEnglish: true,
  studyTab: 'commentary',
  selectedVerse: null,
  speakingVerse: null,
  speechRate: 1.0,

  // Search
  searchQuery: '',
  searchCategory: 'all',

  // Bookmarks
  bookmarkTag: 'ALL',
  bookmarkQuery: '',

  // Worship Orders
  draftMetaOverrides: {},
  activeOrderId: INITIAL_WORSHIP_ORDERS[0].id,
  worshipCategory: 'ALL',
  worshipEditOpen: false,
  worshipImportTab: 'search', // search | url | text
  liveSearchQuery: '추도예배 순서지',
  liveSearchResults: [],
  liveSearchStatus: '',
  liveVerificationError: '',
  liveFetching: false,
  showLiveImporter: false,

  // Admin
  adminRoleFilter: 'ALL',
  adminSearchQuery: '',

  // Hymns
  activeHymnNumber: HYMNS[0].number,
  hymnSearchQuery: '',
  hymnFilterMode: 'all', // all | builtin | linked
  hymnRangeIdx: 0,
  hymnSidebarOpen: false,
  showHymnLinkForm: false,
  playingHymnNumber: null,
  hymnViewMode: 'both', // both | sheet | lyrics
  hymnPianoStyle: 'melodyLead', // melodyLead | melodyOnly | chord | arpeggio
  hymnTempoScale: 1.0,
  hymnTranspose: 0,
  showAbcImporter: false,
  customAbcHymn: null
};

export function createCloudStore(onChange) {
  return new CloudUserStore(onChange);
}

export function applyThemeAndFont() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.style.setProperty('--scripture-size', `${state.fontSize}px`);
  const btn = document.getElementById('btn-theme-toggle');
  if (btn) btn.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon', 15);
}

export function getBook(bookId) {
  return BIBLE_BOOKS.find((b) => b.id === bookId) || BIBLE_BOOKS[0];
}

export function getAllWorshipOrders(cloud) {
  return [...cloud.sharedOrders, ...cloud.savedOrders, ...INITIAL_WORSHIP_ORDERS];
}

export function getActiveTabs(cloud) {
  if (!cloud.isAdmin()) return BASE_TABS;
  return [...BASE_TABS, { id: 'admin', label: '관리', icon: 'shield' }];
}

export function interpolateMeta(text, meta = {}) {
  return String(text || '')
    .replace(/\{\{honoree\}\}/g, meta.honoree || '고인/가정')
    .replace(/\{\{occasion\}\}/g, meta.occasion || '예배')
    .replace(/\{\{leader\}\}/g, meta.leader || '인도자')
    .replace(/\{\{prayerPerson\}\}/g, meta.prayerPerson || '기도자');
}

export function getEffectiveMeta(order) {
  return { ...(order.meta || {}), ...(state.draftMetaOverrides[order.id] || {}) };
}

function buildWorshipSearchCorpus(cloud) {
  return getAllWorshipOrders(cloud).map((o) => ({
    id: `worship:${o.id}`,
    type: 'worship',
    title: o.title,
    subtitle: `${o.category} · ${o.sourceName}`,
    body: `${o.subtitle || ''} ${(o.steps || []).map((s) => `${s.title} ${s.content}`).join(' ')}`,
    tags: ['예배순서지', o.category],
    action: { tab: 'worship', orderId: o.id }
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

export function runUnifiedSearch(cloud, query, category = 'all', limit = 50) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  if (category === 'bible') return searchFullBible(trimmed, { limit });
  if (category === 'hymn') return searchAllHymnsForUnified(trimmed, limit);
  if (category === 'worship') {
    return fuzzySearchItems(buildWorshipSearchCorpus(cloud), trimmed, { category: 'worship', limit });
  }

  const bibleHits = searchFullBible(trimmed, { limit: 35 });
  const hymnHits = searchAllHymnsForUnified(trimmed, 18);
  const worshipHits = fuzzySearchItems(buildWorshipSearchCorpus(cloud), trimmed, { category: 'worship', limit: 12 });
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
    const orderId = refKey.replace(/^worship:/, '');
    return { label: '예배', action: { tab: 'worship', orderId, worshipCategory: 'ALL' } };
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

export function createNavigator({ render }) {
  return function navigateTo(action) {
    if (!action) return;
    if (action.tab) state.tab = action.tab;
    if (action.chapterKey && hasChapterKey(action.chapterKey, state.customChapters)) {
      state.activeChapterKey = action.chapterKey;
      state.pickerBookId = parseChapterKey(action.chapterKey).bookId;
      state.selectedVerse = action.verse || null;
      state.showBookPicker = false;
    }
    if (action.hymnNumber) {
      const num = Math.max(1, Math.min(645, Number(action.hymnNumber) || 1));
      if (state.activeHymnNumber !== num || state.customAbcHymn) {
        audio.stopHymn();
        state.playingHymnNumber = null;
        state.customAbcHymn = null;
      }
      state.activeHymnNumber = num;
      state.hymnRangeIdx = Math.min(HYMN_RANGES.length - 1, Math.floor((num - 1) / 100));
      state.showHymnLinkForm = false;
      state.hymnSidebarOpen = false;
    }
    if (action.worshipCategory) state.worshipCategory = action.worshipCategory;
    if (action.orderId) state.activeOrderId = action.orderId;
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
