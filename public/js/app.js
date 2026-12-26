/**
 * 말씀25 Unified Bible PWA Application Controller
 * - Firebase Auth (Google Sign-In) + Firestore RBAC (관리자 / 승인된 사용자 / 승인 대기)
 * - Korean Fuzzy Search, Bookmarks, Live 대한예수교장로회(합동) Verified Worship Orders
 */

import {
  BIBLE_BOOKS,
  HYMNS,
  DAILY_DEVOTIONALS,
  INITIAL_WORSHIP_ORDERS
} from './data.js';
import {
  ensureKrvLoaded,
  ensureKjvLoaded,
  isFullBibleLoaded,
  isKjvLoaded,
  getBibleStats,
  getChapterData,
  getAdjacentChapterKey,
  hasChapterKey,
  parseChapterKey,
  searchFullBible,
  warmBibleSearchIndex
} from './bibleLoader.js';
import { fuzzySearchItems, highlightText } from './fuzzySearch.js';
import { CloudUserStore, HIGHLIGHT_COLORS } from './cloudStore.js';
import {
  auth,
  normalizeLocalhostIfNeeded,
  signInWithGoogle,
  signOutUser,
  getStandaloneUrl
} from './firebase.js';
import abcjs from 'abcjs';
import { parseWorshipOrderText } from './worshipParser.js';
import { AudioEngine } from './audioPlayer.js';
import { getHymnScore } from './hymnScores.js';
import {
  ensureHymnIndexLoaded,
  getAllHymnEntries,
  getHymnEntry,
  getHymnIndexStatus,
  searchHymnCatalog,
  extractYoutubeVideoId,
  buildYoutubeEmbedUrl,
  buildYoutubeWatchUrl,
  buildYoutubeSearchUrl,
  OFFICIAL_HYMN_KOREA_URL
} from './hymnCatalog.js';

const BASE_TABS = [
  { id: 'today', label: '오늘', icon: '☀️' },
  { id: 'bible', label: '성경', icon: '📖' },
  { id: 'search', label: '검색', icon: '🔍' },
  { id: 'bookmarks', label: '북마크', icon: '🔖' },
  { id: 'worship', label: '예배순서지', icon: '🕊️' },
  { id: 'hymns', label: '찬송가', icon: '🎵' }
];

const HYMN_RANGES = [
  { label: '1~100', min: 1, max: 100 },
  { label: '101~200', min: 101, max: 200 },
  { label: '201~300', min: 201, max: 300 },
  { label: '301~400', min: 301, max: 400 },
  { label: '401~500', min: 401, max: 500 },
  { label: '501~600', min: 501, max: 600 },
  { label: '601~645', min: 601, max: 645 }
];

const audio = new AudioEngine();
const cloud = new CloudUserStore(() => render());

const state = {
  tab: 'today',
  theme: 'light',
  fontSize: 17,
  devotionalIdx: 0,
  authBanner: null,

  // Bible state (full 66 books / 1,189 chapters built-in + optional user JSON overrides)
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

  // Search state
  searchQuery: '',
  searchCategory: 'all',

  // Bookmark state
  bookmarkTag: 'ALL',
  bookmarkQuery: '',

  // Worship Order state
  draftMetaOverrides: {},
  activeOrderId: INITIAL_WORSHIP_ORDERS[0].id,
  worshipCategory: 'ALL',
  liveSearchQuery: '추도예배 순서지',
  liveSearchResults: [],
  liveSearchStatus: '',
  liveVerificationError: '',
  liveFetching: false,
  showLiveImporter: false,

  // Admin state
  adminRoleFilter: 'ALL',
  adminSearchQuery: '',

  // Hymns state (Hybrid 1~645 index + 13 built-in PD scores + YouTube redirect/embed)
  activeHymnNumber: HYMNS[0].number,
  hymnSearchQuery: '',
  hymnFilterMode: 'all', // all | builtin | linked
  hymnRangeIdx: 0,
  showHymnLinkForm: false,
  playingHymnNumber: null,
  hymnViewMode: 'both', // both | sheet | lyrics
  hymnPianoStyle: 'melodyLead', // melodyLead | melodyOnly | chord | arpeggio
  hymnTempoScale: 1.0,
  hymnTranspose: 0,
  showAbcImporter: false,
  customAbcHymn: null
};

let currentHymnVisualObj = null;
let searchDebounceTimer = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2800);
}

function applyThemeAndFont() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.style.setProperty('--scripture-size', `${state.fontSize}px`);
  const btn = document.getElementById('btn-theme-toggle');
  if (btn) btn.textContent = state.theme === 'dark' ? '☀️' : '🌙';
}

function getBook(bookId) {
  return BIBLE_BOOKS.find((b) => b.id === bookId) || BIBLE_BOOKS[0];
}

function getAllWorshipOrders() {
  return [...cloud.sharedOrders, ...cloud.savedOrders, ...INITIAL_WORSHIP_ORDERS];
}

function getActiveTabs() {
  if (!cloud.isAdmin()) return BASE_TABS;
  return [...BASE_TABS, { id: 'admin', label: '권한관리', icon: '🛡️' }];
}

async function ensureSignedIn() {
  if (auth.currentUser) return auth.currentUser;
  const res = await signInWithGoogle();
  if (res.user) {
    state.authBanner = null;
    showToast(`${res.user.displayName || '성도'}님, 로그인되었습니다.`);
    render();
    return res.user;
  }
  if (res.needsExternalBrowser) {
    state.authBanner = {
      type: 'external',
      message: '브라우저 팝업이 차단되었거나 미리보기 창에서는 로그인이 제한됩니다. 새 브라우저 창에서 열어 Google 로그인을 진행해 주세요.'
    };
    render();
  } else if (res.errorMessage) {
    showToast(res.errorMessage);
  }
  return null;
}

async function ensureApprovedUser() {
  const user = await ensureSignedIn();
  if (!user) return null;
  if (cloud.isApprovedOrAdmin()) return user;
  showToast('관리자 승인 후 이용 가능한 기능입니다. 승인 요청 정보를 입력해 주세요.');
  openApprovalRequestModal();
  return null;
}

function renderRoleBadge(role) {
  if (role === 'admin') return '<span class="badge badge-accent">🛡️ 관리자</span>';
  if (role === 'approved') return '<span class="badge badge-success">✅ 승인된 사용자</span>';
  if (role === 'rejected') return '<span class="badge" style="color:var(--danger);">⛔ 승인 거절</span>';
  return '<span class="badge">⏳ 승인 대기</span>';
}

function renderAuthControls() {
  const host = document.getElementById('auth-controls');
  const banner = document.getElementById('auth-banner-slot');
  if (!host) return;

  if (cloud.user) {
    const label = esc(cloud.user.displayName || cloud.user.email || '내 계정');
    const role = cloud.getRole();
    host.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;">
        ${renderRoleBadge(role)}
        <button class="btn btn-sm" id="btn-sign-out" title="${label} 로그아웃">로그아웃</button>
      </div>
    `;
    document.getElementById('btn-sign-out').onclick = async () => {
      await signOutUser();
      if (state.tab === 'admin') state.tab = 'today';
      showToast('로그아웃되었습니다.');
    };
  } else {
    host.innerHTML = `<button class="btn btn-sm btn-primary" id="btn-sign-in">Sign in with Google</button>`;
    document.getElementById('btn-sign-in').onclick = () => ensureSignedIn();
  }

  if (banner) {
    const parts = [];
    if (state.authBanner) {
      const standalone = getStandaloneUrl().toString();
      parts.push(`
        <div role="alert" class="card" style="margin-top:12px;margin-bottom:0;background:var(--accent-bg);border-color:var(--accent);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <span style="font-size:13px;">${esc(state.authBanner.message)}</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <a class="btn btn-sm btn-primary" href="${esc(standalone)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Open in Browser to Sign In</a>
            <button class="btn btn-sm" id="btn-dismiss-auth-banner">닫기</button>
          </div>
        </div>
      `);
    }
    if (cloud.user && cloud.profileLoaded && !cloud.isApprovedOrAdmin()) {
      const role = cloud.getRole();
      parts.push(`
        <div role="status" class="card" style="margin-top:12px;margin-bottom:0;background:var(--surface-subtle);border-color:var(--accent);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;">
          <div style="font-size:13px;">
            <strong>${role === 'rejected' ? '⛔ 사용 승인이 거절되었습니다.' : '⏳ 관리자 승인 대기 중입니다.'}</strong>
            <span class="muted"> 성경·검색·찬송 열람은 가능하며, 북마크·형광펜·예배순서지 저장은 관리자 승인 후 활성화됩니다.</span>
          </div>
          <button class="btn btn-sm btn-primary" id="btn-open-approval-modal">승인 요청 정보 입력</button>
        </div>
      `);
    }
    if (cloud.lastError) {
      parts.push(`
        <div role="alert" class="card" style="margin-top:12px;margin-bottom:0;border-color:var(--danger);font-size:13px;color:var(--danger);">
          데이터 동기화 중 오류가 발생했습니다: ${esc(cloud.lastError)}
        </div>
      `);
    }
    banner.innerHTML = parts.join('');

    const dismissBtn = document.getElementById('btn-dismiss-auth-banner');
    if (dismissBtn) {
      dismissBtn.onclick = () => {
        state.authBanner = null;
        renderAuthControls();
      };
    }
    const openApprovalBtn = document.getElementById('btn-open-approval-modal');
    if (openApprovalBtn) {
      openApprovalBtn.onclick = () => openApprovalRequestModal();
    }
  }
}

function buildWorshipSearchCorpus() {
  return getAllWorshipOrders().map((o) => ({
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

function runUnifiedSearch(query, category = 'all', limit = 50) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  if (category === 'bible') {
    return searchFullBible(trimmed, { limit });
  }
  if (category === 'hymn') {
    return searchAllHymnsForUnified(trimmed, limit);
  }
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

function resolveBookmarkNavigation(b) {
  if (!b) return null;
  const refKey = String(b.refKey || '');

  if (b.type === 'hymn' || refKey.startsWith('hymn:')) {
    const numMatch = refKey.match(/^hymn:(\d+)/) || String(b.title || '').match(/(\d+)\s*장/);
    const hymnNumber = numMatch ? parseInt(numMatch[1], 10) : HYMNS[0].number;
    return {
      label: '🎵 찬송가',
      action: { tab: 'hymns', hymnNumber }
    };
  }

  if (b.type === 'worship' || refKey.startsWith('worship:')) {
    const orderId = refKey.replace(/^worship:/, '');
    return {
      label: '🕊️ 예배순서지',
      action: { tab: 'worship', orderId, worshipCategory: 'ALL' }
    };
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
    return {
      label: '📖 성경',
      action: { tab: 'bible', chapterKey, verse }
    };
  }

  return null;
}

function navigateTo(action) {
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
  }
  if (action.worshipCategory) state.worshipCategory = action.worshipCategory;
  if (action.orderId) state.activeOrderId = action.orderId;
  render();
  if (action.tab === 'bible' && action.verse) {
    requestAnimationFrame(() => {
      const verseEl = document.querySelector(`[data-verse="${action.verse}"]`);
      if (verseEl) {
        verseEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function renderNavs() {
  const desktopNav = document.getElementById('desktop-nav');
  const bottomNav = document.getElementById('bottom-nav');
  const tabs = getActiveTabs();
  const bmCount = cloud.listBookmarks().length;
  const pendingCount = cloud.allUsers.filter((u) => u.role === 'pending').length;

  bottomNav.style.setProperty('--nav-cols', String(tabs.length));

  desktopNav.innerHTML = tabs
    .map((t) => {
      let badge = '';
      if (t.id === 'bookmarks' && bmCount) badge = ` (${bmCount})`;
      if (t.id === 'admin' && pendingCount) badge = ` (${pendingCount})`;
      return `
        <button class="nav-pill ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}">
          ${t.icon} ${t.label}${badge}
        </button>
      `;
    })
    .join('');

  bottomNav.innerHTML = tabs
    .map((t) => {
      const dot = t.id === 'admin' && pendingCount ? ` (${pendingCount})` : '';
      return `
        <button class="bnav-btn ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}">
          <span class="bnav-icon">${t.icon}</span>
          <span>${t.label}${dot}</span>
        </button>
      `;
    })
    .join('');

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.onclick = () => {
      state.tab = btn.dataset.tab;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });
}

/* ==================== TAB 1: TODAY ==================== */
function renderToday() {
  const dev = DAILY_DEVOTIONALS[state.devotionalIdx % DAILY_DEVOTIONALS.length];
  const isBm = cloud.isBookmarked(`dev:${dev.id}`);

  return `
    <section class="card card-hero">
      <div class="section-header" style="margin-bottom:8px;">
        <span class="badge" style="background:rgba(255,255,255,0.18);color:#fff;">${esc(dev.dateLabel)}</span>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" style="background:rgba(255,255,255,0.15);color:#fff;border-color:rgba(255,255,255,0.25);" id="btn-dev-next">다른 말씀 ↻</button>
          <button class="btn btn-sm" style="background:rgba(255,255,255,0.15);color:#fff;border-color:rgba(255,255,255,0.25);" id="btn-dev-bm">${isBm ? '🔖 저장됨' : '🔖 북마크'}</button>
        </div>
      </div>
      <h1 style="font-size:21px;font-weight:700;margin-bottom:10px;line-height:1.35;">${esc(dev.title)}</h1>
      <p class="scripture-font" style="color:rgba(255,255,255,0.95);margin-bottom:8px;">"${esc(dev.verseText)}"</p>
      <div class="muted" style="font-size:13px;margin-bottom:14px;">— ${esc(dev.verseRef)} (개역한글)</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button class="btn btn-sm" style="background:#fff;color:#1E3A5F;border:none;" id="btn-dev-open-bible">📖 본문 전체 읽기</button>
      </div>
    </section>

    <div class="card">
      <div class="section-header">
        <span class="section-title">성경 66권 전체 Fuzzy 통합 검색</span>
        <span class="badge badge-accent">오타 · 초성 · 장절 검색</span>
      </div>
      <form id="today-search-form" style="display:flex;gap:8px;">
        <input class="input" id="today-search-input" placeholder="예: 요 3:16, 요한복응, ㅇㅎㅂㅇ, 하나님 세상 사량, ㅊㄷㅇㅂ..." autocomplete="off" />
        <button class="btn btn-primary" type="submit">검색</button>
      </form>
      <div class="chip-row" style="margin-top:10px;">
        ${['요 3:16', '요한복응', 'ㅇㅎㅂㅇ', '하나님 세상 사량', '여화와 목자', '추도애배']
          .map((q) => `<button class="chip quick-fuzzy-chip" data-q="${esc(q)}">"${esc(q)}"</button>`)
          .join('')}
      </div>
    </div>

    <div class="quick-grid" style="margin-bottom:14px;">
      <button class="quick-tile" data-jump-tab="bible">
        <div style="font-size:22px;">📖</div>
        <div class="quick-tile-title">성경 66권 전체</div>
        <div class="quick-tile-desc">개역한글 · KJV 1,189장 내장</div>
      </button>
      <button class="quick-tile" data-jump-tab="hymns">
        <div style="font-size:22px;">🎵</div>
        <div class="quick-tile-title">찬송가 · 악보</div>
        <div class="quick-tile-desc">4성부 악보 · 피아노 반주</div>
      </button>
      <button class="quick-tile" data-jump-tab="worship">
        <div style="font-size:22px;">🕊️</div>
        <div class="quick-tile-title">실시간 예배순서지</div>
        <div class="quick-tile-desc">예장합동 검증 추도·가정예배</div>
      </button>
      <button class="quick-tile" data-jump-tab="bookmarks">
        <div style="font-size:22px;">🔖</div>
        <div class="quick-tile-title">말씀 북마크 (${cloud.listBookmarks().length})</div>
        <div class="quick-tile-desc">형광펜 · 태그 · 묵상 메모</div>
      </button>
    </div>

    <div class="card">
      <div class="section-title" style="margin-bottom:8px;">🌿 오늘의 묵상</div>
      <p style="font-size:14px;line-height:1.8;color:var(--ink);">${esc(dev.meditation)}</p>
      <div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:var(--surface-subtle);">
        <div style="font-size:12px;font-weight:700;color:var(--primary);margin-bottom:4px;">🙏 오늘의 기도</div>
        <p style="font-size:13.5px;line-height:1.75;color:var(--ink-muted);">${esc(dev.prayer)}</p>
      </div>
      <div style="margin-top:10px;font-size:13px;color:var(--accent);font-weight:600;">
        ✝ 십자가 묵상: ${esc(dev.crossThought)}
      </div>
    </div>
  `;
}

/* ==================== TAB 2: BIBLE (ALL 66 BOOKS / 1,189 CHAPTERS) ==================== */
function renderBible() {
  const ch = getChapterData(state.activeChapterKey, state.customChapters);
  const book = getBook(ch.bookId);
  const prevKey = getAdjacentChapterKey(state.activeChapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.activeChapterKey, 1);
  const unit = book.id === 'psa' ? '편' : '장';
  const chLabel = `${book.name} ${ch.chapter}${unit}`;
  const pickerBook = getBook(state.pickerBookId || ch.bookId);
  const pickerUnit = pickerBook.id === 'psa' ? '편' : '장';
  const stats = getBibleStats();

  const bookPickerHtml = state.showBookPicker
    ? `
    <div class="card">
      <div class="section-header">
        <div>
          <span class="section-title">성경 66권 전체 목차 (1,189장 내장)</span>
          <div class="soft" style="font-size:11.5px;">권을 선택한 뒤 아래 장 번호를 누르면 바로 본문이 열립니다.</div>
        </div>
        <button class="btn btn-sm" id="btn-close-picker">닫기 ✕</button>
      </div>
      <div class="chip-row" style="margin-bottom:10px;">
        <button class="chip ${state.bookTestamentFilter === 'ALL' ? 'active' : ''}" data-testament="ALL">전체 (66권)</button>
        <button class="chip ${state.bookTestamentFilter === 'OT' ? 'active' : ''}" data-testament="OT">구약 (39권)</button>
        <button class="chip ${state.bookTestamentFilter === 'NT' ? 'active' : ''}" data-testament="NT">신약 (27권)</button>
      </div>
      <div class="book-grid">
        ${BIBLE_BOOKS.filter((b) => {
          if (state.bookTestamentFilter === 'OT') return b.testament === 'OT';
          if (state.bookTestamentFilter === 'NT') return b.testament === 'NT';
          return true;
        })
          .map((b) => {
            const isActive = b.id === pickerBook.id;
            return `
            <button class="book-btn has-text ${isActive ? 'active' : ''}" data-book-id="${b.id}">
              <div style="font-weight:700;">${esc(b.name)}</div>
              <div style="font-size:11px;opacity:0.78;">${b.chapters}${b.id === 'psa' ? '편' : '장'} · ${esc(b.abbr)}</div>
            </button>
          `;
          })
          .join('')}
      </div>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <strong style="font-size:14px;">📖 ${esc(pickerBook.name)} 장 선택 (1 ~ ${pickerBook.chapters}${pickerUnit})</strong>
          <span class="soft" style="font-size:11.5px;">${esc(pickerBook.summary)}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px;max-height:220px;overflow-y:auto;padding-right:2px;">
          ${Array.from({ length: pickerBook.chapters }, (_, i) => {
            const cNum = i + 1;
            const cKey = `${pickerBook.id}:${cNum}`;
            const isCur = cKey === state.activeChapterKey;
            return `<button class="btn btn-sm ${isCur ? 'btn-primary' : ''}" style="padding:6px 4px;justify-content:center;" data-chapter-key="${cKey}">${cNum}</button>`;
          }).join('')}
        </div>
      </div>

      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
        <span class="soft" style="font-size:12px;">개역한글(1961) · KJV 66권 전체가 기본 내장되어 있습니다. 필요 시 별도 번역 JSON을 추가로 열 수 있습니다.</span>
        <label class="btn btn-sm" style="cursor:pointer;">
          📂 추가 성경 JSON 열기
          <input type="file" id="input-import-bible" accept=".json" style="display:none;" />
        </label>
      </div>
    </div>
  `
    : '';

  const chapterChipsHtml = `
    <div class="chip-row" style="margin-bottom:12px;">
      <span class="soft" style="font-size:12px;align-self:center;white-space:nowrap;">${esc(book.abbr)}:</span>
      ${Array.from({ length: book.chapters }, (_, i) => {
        const cNum = i + 1;
        const k = `${book.id}:${cNum}`;
        return `<button class="chip ${k === state.activeChapterKey ? 'active' : ''}" data-chapter-key="${k}">${cNum}${unit}</button>`;
      }).join('')}
    </div>
  `;

  const selectedVerseObj = state.selectedVerse
    ? ch.verses.find((v) => v.v === state.selectedVerse)
    : null;

  const verseActionBar = selectedVerseObj
    ? (() => {
        const refKey = `${state.activeChapterKey}:${selectedVerseObj.v}`;
        const isBm = cloud.isBookmarked(refKey);
        const hl = cloud.getHighlight(refKey);
        return `
        <div class="card" style="position:sticky;top:66px;z-index:20;background:var(--surface-subtle);padding:12px 14px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:13px;">${esc(book.name)} ${ch.chapter}:${selectedVerseObj.v} 선택됨</strong>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${HIGHLIGHT_COLORS.map(
                (c) =>
                  `<button class="color-dot ${hl === c.id ? 'active' : ''}" style="background:${c.hex};" data-hl-color="${c.id}" title="${c.label} 형광펜"></button>`
              ).join('')}
              <button class="btn btn-sm" data-hl-color="">지우기</button>
              <button class="btn btn-sm btn-primary" id="btn-verse-bm">${isBm ? '🔖 북마크 편집' : '🔖 북마크 저장'}</button>
              <button class="btn btn-sm" id="btn-verse-copy">📋 복사</button>
            </div>
          </div>
        </div>
      `;
      })()
    : '';

  const studyHtml = ch.study
    ? `
    <div class="card">
      <div class="section-header">
        <span class="section-title">📚 성경 Study · 해설 · 묵상 · Q&A</span>
        <div class="chip-row">
          <button class="chip ${state.studyTab === 'commentary' ? 'active' : ''}" data-study-tab="commentary">해설·핵심</button>
          <button class="chip ${state.studyTab === 'meditation' ? 'active' : ''}" data-study-tab="meditation">묵상</button>
          <button class="chip ${state.studyTab === 'qa' ? 'active' : ''}" data-study-tab="qa">Q&A</button>
        </div>
      </div>
      ${
        state.studyTab === 'commentary'
          ? `<p style="font-size:13.5px;font-weight:600;margin-bottom:6px;color:var(--primary);">${esc(ch.study.summary)}</p>
             <p style="font-size:14px;line-height:1.75;color:var(--ink-muted);">${esc(ch.study.commentary)}</p>`
          : state.studyTab === 'meditation'
          ? `<p style="font-size:14px;line-height:1.8;color:var(--ink);">${esc(ch.study.meditation)}</p>`
          : (ch.study.qa || [])
              .map(
                (qa) => `
              <div style="padding:10px 12px;border-radius:10px;background:var(--surface-subtle);margin-bottom:8px;">
                <div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">Q. ${esc(qa.q)}</div>
                <div style="font-size:13.5px;color:var(--ink-muted);">A. ${esc(qa.a)}</div>
              </div>
            `
              )
              .join('')
      }
    </div>
  `
    : '';

  return `
    <div class="card" style="padding:14px 16px;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="btn-toggle-picker">📖 ${esc(chLabel)} ▾</button>
          <button class="btn btn-sm" id="btn-toggle-en">${state.showEnglish ? '한영 대조 ON' : '한글만 보기'}</button>
          <button class="btn btn-sm ${audio.speaking ? 'btn-accent' : ''}" id="btn-tts-toggle">
            ${audio.speaking ? '⏹ 낭독 중지' : '🔊 음성 낭독'}
          </button>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" id="btn-prev-ch" ${!prevKey ? 'disabled' : ''}>◀ 이전</button>
          <button class="btn btn-sm" id="btn-next-ch" ${!nextKey ? 'disabled' : ''}>다음 ▶</button>
        </div>
      </div>
    </div>

    ${bookPickerHtml}
    ${chapterChipsHtml}
    ${verseActionBar}

    <article class="card">
      <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--border);">
        <div>
          <div class="soft" style="font-size:12px;">${esc(book.en)} Chapter ${ch.chapter} · 개역한글(1961)${state.showEnglish ? ' + KJV' : ''} · 총 ${ch.verses.length}절</div>
          <h1 style="font-size:19px;font-weight:700;margin-top:2px;">${ch.title && ch.title !== chLabel ? `${esc(chLabel)} — ${esc(ch.title)}` : esc(chLabel)}</h1>
        </div>
        <span class="badge ${stats.loaded ? 'badge-success' : 'badge-accent'}">
          ${stats.loaded ? '66권 · 1,189장 전체 내장' : '전체 본문 불러오는 중...'}
        </span>
      </div>
      ${
        ch.loading
          ? `<div style="text-align:center;padding:34px 16px;" class="muted">📖 성경 66권 전체 본문을 불러오는 중입니다...</div>`
          : `
        <div id="verses-list">
          ${ch.verses
            .map((v) => {
              const refKey = `${state.activeChapterKey}:${v.v}`;
              const hl = cloud.getHighlight(refKey);
              const bm = cloud.getBookmarkByRefKey(refKey);
              const isSel = state.selectedVerse === v.v;
              const isSpk = state.speakingVerse === v.v;
              return `
              <div class="verse-row ${hl ? `hl-${hl}` : ''} ${isSel ? 'selected' : ''} ${isSpk ? 'speaking' : ''}" data-verse="${v.v}">
                <div class="scripture-font">
                  <span class="verse-num">${v.v}</span>${esc(v.ko)}
                  ${bm ? '<span title="북마크됨" style="margin-left:6px;font-size:13px;">🔖</span>' : ''}
                </div>
                ${state.showEnglish && v.en ? `<div class="verse-en">${esc(v.en)}</div>` : ''}
                ${bm && bm.note ? `<div style="margin-top:5px;padding-left:30px;font-size:12px;color:var(--accent);">📝 ${esc(bm.note)}</div>` : ''}
              </div>
            `;
            })
            .join('')}
        </div>
      `
      }
      <div class="soft" style="margin-top:12px;font-size:12px;">
        💡 원하는 구절을 터치하면 형광펜·북마크·묵상 메모·복사가 가능합니다.
      </div>
    </article>

    ${studyHtml}
  `;
}

/* ==================== TAB 3: FUZZY SEARCH ==================== */
let lastSearchResults = [];

function renderSearchResultsHtml() {
  const results = state.searchQuery.trim()
    ? runUnifiedSearch(state.searchQuery, state.searchCategory, 50)
    : [];
  lastSearchResults = results;

  const typeLabel = {
    bible: '📖 성경',
    hymn: '🎵 찬송가',
    worship: '🕊️ 예배순서지'
  };

  if (!state.searchQuery.trim()) {
    return `
      <div class="card" style="text-align:center;padding:34px 20px;">
        <div style="font-size:32px;margin-bottom:8px;">🔍</div>
        <div style="font-weight:700;margin-bottom:6px;">성경 66권 전체(31,103절) · 새찬송가 645곡 · 예배순서지 통합 검색</div>
        <p class="muted" style="font-size:13.5px;max-width:480px;margin:0 auto;">
          장·절 직접 검색(요 3:16, 시 23, 계 21:4), 새찬송가·통일찬송가 장수(305, 통일405), 한글 자모 오타 보정(요한복응 → 요한복음, 여화와 목자 → 여호와 목자),
          초성 검색(ㅇㅎㅂㅇ, ㅊㄷㅇㅂ), 다중 키워드 비연속 매칭을 모두 지원합니다.
        </p>
      </div>
    `;
  }

  if (results.length === 0) {
    return `
      <div class="card" style="text-align:center;padding:32px 20px;">
        <div style="font-weight:700;margin-bottom:4px;">"${esc(state.searchQuery)}"에 대한 유사 결과를 찾지 못했습니다.</div>
        <div class="soft" style="font-size:13px;">다른 키워드나 초성, 성경 장·절(예: 요 3:16)로 다시 검색해 보세요.</div>
      </div>
    `;
  }

  return `
    <div class="soft" style="font-size:13px;margin:0 0 10px 4px;">
      총 <strong>${results.length}</strong>건 발견 (유사도 높은 순 정렬${isFullBibleLoaded() ? ' · 성경 66권 전체 대상' : ''})
    </div>
    ${results
      .map(
        (r, idx) => `
      <div class="card search-result-card" data-result-idx="${idx}" style="cursor:pointer;padding:15px 16px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="badge">${typeLabel[r.item.type] || r.item.type}</span>
            <span class="badge badge-accent">${esc(r.matchField)} · ${esc(r.matchReason)}</span>
          </div>
          <span class="badge badge-success">일치도 ${r.percent}%</span>
        </div>
        <div style="font-size:15.5px;font-weight:700;margin-bottom:4px;">
          ${highlightText(r.item.title, r.matchedTerms)}
        </div>
        ${r.item.subtitle ? `<div class="soft" style="font-size:12px;margin-bottom:5px;">${highlightText(r.item.subtitle, r.matchedTerms)}</div>` : ''}
        <div style="font-size:13.5px;color:var(--ink-muted);line-height:1.65;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">
          ${highlightText(r.item.body.slice(0, 220), r.matchedTerms)}
        </div>
      </div>
    `
      )
      .join('')}
  `;
}

function renderSearch() {
  return `
    <div class="card">
      <div class="section-header">
        <h1 class="section-title">통합 Fuzzy 검색 (성경 66권 · 찬송가 · 예배순서지)</h1>
        <span class="badge badge-accent">초성 · 오타 · 장절 지원</span>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input
          class="input"
          id="fuzzy-search-input"
          value="${esc(state.searchQuery)}"
          placeholder="정확히 일치하지 않아도 검색됩니다 (예: 요 3:16, 요한복응, ㅇㅎㅂㅇ, 하나님 세상 사량)"
          autocomplete="off"
        />
        <button class="btn" id="btn-clear-search" style="${state.searchQuery ? '' : 'display:none;'}">지우기</button>
      </div>
      <div class="chip-row" style="margin-bottom:8px;">
        ${[
          ['all', '전체'],
          ['bible', '성경 (66권)'],
          ['hymn', '찬송가 (645곡)'],
          ['worship', '예배순서지']
        ]
          .map(
            ([id, label]) =>
              `<button class="chip ${state.searchCategory === id ? 'active' : ''}" data-search-cat="${id}">${label}</button>`
          )
          .join('')}
      </div>
      <div class="chip-row">
        <span class="soft" style="font-size:12px;align-self:center;">추천 테스트:</span>
        ${['요 3:16', '요한복응', 'ㅇㅎㅂㅇ', '여화와 목자', '하나님 세상 사량', 'ㅊㄷㅇㅂ', 'sheperd']
          .map((q) => `<button class="chip sample-query-chip" data-q="${esc(q)}">${esc(q)}</button>`)
          .join('')}
      </div>
    </div>

    <div id="fuzzy-search-results">${renderSearchResultsHtml()}</div>
  `;
}

/* ==================== TAB 4: BOOKMARKS ==================== */
function renderBookmarks() {
  if (!cloud.user) {
    return `
      <div class="card" style="text-align:center;padding:38px 20px;">
        <div style="font-size:34px;margin-bottom:10px;">🔖</div>
        <h1 style="font-size:18px;font-weight:700;margin-bottom:6px;">성경 · 말씀 북마크 동기화</h1>
        <p class="muted" style="font-size:13.5px;max-width:420px;margin:0 auto 16px;">
          Google 로그인 후 관리자 승인을 받으면 성경 북마크, 형광펜, 묵상 메모, 교회 공용·개인 예배순서지를 모든 기기에서 동기화할 수 있습니다.
        </p>
        <button class="btn btn-primary" id="btn-bm-signin">Sign in with Google</button>
      </div>
    `;
  }

  if (!cloud.isApprovedOrAdmin()) {
    const profile = cloud.userProfile || {};
    const role = cloud.getRole();
    return `
      <div class="card" style="padding:24px 20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <h1 style="font-size:18px;font-weight:700;">${role === 'rejected' ? '⛔ 사용 승인이 제한된 계정입니다' : '⏳ 관리자 승인 대기 중'}</h1>
          ${renderRoleBadge(role)}
        </div>
        <p class="muted" style="font-size:13.5px;margin-bottom:16px;">
          북마크·형광펜·예배순서지 저장 및 교회 공용 예배순서지 열람은 <strong>관리자</strong> 또는 <strong>승인된 사용자</strong>만 이용할 수 있습니다. 아래 정보를 입력해 두시면 관리자가 빠르게 확인 후 승인해 드립니다.
        </p>
        <form id="inline-approval-form" style="display:flex;flex-direction:column;gap:10px;">
          <div class="meta-grid">
            <div>
              <label class="soft" style="font-size:11.5px;">이름 / 표시명</label>
              <input class="input" id="appr-name" maxlength="80" value="${esc(profile.displayName || cloud.user.displayName || '')}" required />
            </div>
            <div>
              <label class="soft" style="font-size:11.5px;">소속 교회 (예: 분당우리교회)</label>
              <input class="input" id="appr-church" maxlength="100" value="${esc(profile.churchName || '')}" placeholder="소속 교회명을 입력해 주세요" />
            </div>
          </div>
          <div>
            <label class="soft" style="font-size:11.5px;">승인 요청 메모 (직분 / 구역 / 안내사항)</label>
            <textarea class="textarea" id="appr-note" maxlength="300" placeholder="관리자가 확인할 수 있도록 간단한 소개를 남겨 주세요.">${esc(profile.requestNote || '')}</textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button class="btn btn-primary" type="submit">승인 요청 정보 저장</button>
          </div>
        </form>
      </div>
    `;
  }

  const all = cloud.listBookmarks();
  const tags = cloud.allTags();

  return `
    <div class="card">
      <div class="section-header">
        <h1 class="section-title">성경 · 말씀 북마크 (${all.length})</h1>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm" id="btn-bm-export">⬇ 백업</button>
          <label class="btn btn-sm" style="cursor:pointer;">
            ⬆ 복원
            <input type="file" id="input-bm-import" accept=".json" style="display:none;" />
          </label>
        </div>
      </div>
      <input
        class="input"
        id="bm-search-input"
        value="${esc(state.bookmarkQuery)}"
        placeholder="북마크 내 Fuzzy 검색 (제목, 본문, 메모, 태그)..."
        style="margin-bottom:10px;"
        autocomplete="off"
      />
      <div class="chip-row">
        <button class="chip ${state.bookmarkTag === 'ALL' ? 'active' : ''}" data-bm-tag="ALL">전체 (${all.length})</button>
        ${tags
          .map((t) => {
            const cnt = all.filter((b) => (b.tags || []).includes(t)).length;
            return `<button class="chip ${state.bookmarkTag === t ? 'active' : ''}" data-bm-tag="${esc(t)}">#${esc(t)} (${cnt})</button>`;
          })
          .join('')}
      </div>
    </div>

    <div id="bm-search-results">${renderBookmarkResultsHtml()}</div>
  `;
}

function renderBookmarkResultsHtml() {
  const all = cloud.listBookmarks();
  let filtered = all.filter((b) => state.bookmarkTag === 'ALL' || (b.tags || []).includes(state.bookmarkTag));

  if (state.bookmarkQuery.trim()) {
    const searchable = filtered.map((b) => ({
      id: b.id,
      type: 'bookmark',
      title: b.title,
      subtitle: (b.tags || []).join(' '),
      body: `${b.content || ''} ${b.note || ''}`,
      tags: b.tags || [],
      raw: b
    }));
    filtered = fuzzySearchItems(searchable, state.bookmarkQuery, { limit: 100 }).map((r) => r.item.raw);
  }

  if (filtered.length === 0) {
    return `
      <div class="card" style="text-align:center;padding:34px 20px;">
        <div style="font-size:30px;margin-bottom:8px;">🔖</div>
        <div style="font-weight:700;margin-bottom:4px;">저장된 북마크가 없습니다</div>
        <div class="soft" style="font-size:13px;">성경 구절, 오늘의 말씀, 찬송가, 예배순서지를 북마크하고 묵상 메모를 남겨보세요.</div>
      </div>
    `;
  }

  return filtered
    .map((b) => {
      const nav = resolveBookmarkNavigation(b);
      return `
        <div class="card ${nav ? 'bookmark-card-clickable' : ''}" ${
          nav ? `data-bm-open="${esc(b.refKey)}" role="button" tabindex="0" title="${esc(nav.label)} 바로 이동"` : ''
        } style="border-left:4px solid ${
          HIGHLIGHT_COLORS.find((c) => c.id === b.color)?.hex || 'var(--accent)'
        };">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
              ${nav ? `<span class="badge">${nav.label}</span>` : ''}
              <strong style="font-size:15px;">${esc(b.title)}</strong>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              ${
                nav
                  ? `<button class="btn btn-sm btn-primary" data-bm-goto="${esc(b.refKey)}">이동 →</button>`
                  : ''
              }
              <button class="btn btn-sm" data-bm-edit="${esc(b.refKey)}">메모</button>
              <button class="btn btn-sm" style="color:var(--danger);" data-bm-del="${esc(b.refKey)}">삭제</button>
            </div>
          </div>
          <p class="scripture-font" style="font-size:15.5px;margin-bottom:8px;">${esc(b.content)}</p>
          ${
            b.note
              ? `<div style="padding:8px 10px;border-radius:8px;background:var(--surface-subtle);font-size:13px;color:var(--ink-muted);margin-bottom:8px;">📝 ${esc(b.note)}</div>`
              : ''
          }
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${(b.tags || []).map((t) => `<span class="badge badge-accent">#${esc(t)}</span>`).join('')}
            </div>
            <span class="soft" style="font-size:11px;">${nav ? '클릭하여 바로 이동 · ' : ''}${new Date(b.createdAt).toLocaleDateString('ko-KR')}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ==================== TAB 5: LIVE ONLINE WORSHIP ORDERS ==================== */
function interpolateMeta(text, meta = {}) {
  return String(text || '')
    .replace(/\{\{honoree\}\}/g, meta.honoree || '고인/가정')
    .replace(/\{\{occasion\}\}/g, meta.occasion || '예배')
    .replace(/\{\{leader\}\}/g, meta.leader || '인도자')
    .replace(/\{\{prayerPerson\}\}/g, meta.prayerPerson || '기도자');
}

function getEffectiveMeta(order) {
  return { ...(order.meta || {}), ...(state.draftMetaOverrides[order.id] || {}) };
}

function renderWorship() {
  const allOrders = getAllWorshipOrders();
  const categories = ['ALL', '추도예배', '명절예배', '주일예배', '감사예배', '특별예배', '가정예배'];
  const filteredOrders = allOrders.filter(
    (o) => state.worshipCategory === 'ALL' || o.category === state.worshipCategory
  );
  const activeOrder =
    allOrders.find((o) => o.id === state.activeOrderId) ||
    filteredOrders[0] ||
    allOrders[0];

  const activeMeta = activeOrder ? getEffectiveMeta(activeOrder) : {};
  const isBm = activeOrder && cloud.isBookmarked(`worship:${activeOrder.id}`);
  const isOwnedPersonal = Boolean(activeOrder && !activeOrder.isShared && cloud.user && activeOrder.ownerId === cloud.user.uid);
  const isShared = Boolean(activeOrder && activeOrder.isShared);

  const liveImporterHtml = state.showLiveImporter
    ? `
    <div class="card no-print" style="background:var(--surface-subtle);">
      <div class="section-header">
        <span class="section-title">🌐 온라인 실시간 예배순서지 가져오기</span>
        <button class="btn btn-sm" id="btn-close-importer">닫기 ✕</button>
      </div>

      <div style="padding:10px 12px;border-radius:10px;background:var(--success-bg);color:var(--success);font-size:12.5px;font-weight:600;margin-bottom:12px;">
        🛡️ 필수 교단 검증 적용 중: <strong>대한예수교장로회(합동)</strong> 총회 및 소속 교회에서 발행한 예배순서지만 검증 통과 후 가져올 수 있습니다. (타 교단 및 교단 미확인 순서지는 자동 차단)
      </div>

      ${
        state.liveVerificationError
          ? `<div role="alert" style="padding:10px 12px;border-radius:10px;border:1px solid var(--danger);background:var(--surface);color:var(--danger);font-size:12.5px;font-weight:600;margin-bottom:12px;">
              ⛔ 교단 검증 실패: ${esc(state.liveVerificationError)}
            </div>`
          : ''
      }

      <div style="margin-bottom:14px;">
        <label style="font-size:12.5px;font-weight:700;display:block;margin-bottom:6px;">1) 실시간 온라인 예배순서지 검색 (대한예수교장로회 합동 전용)</label>
        <form id="live-search-form" style="display:flex;gap:8px;">
          <input class="input" id="live-search-input" value="${esc(state.liveSearchQuery)}" placeholder="예: 추도예배 순서지, 분당우리교회 추도예배, 사랑의교회 가정예배" />
          <button class="btn btn-primary" type="submit" ${state.liveFetching ? 'disabled' : ''}>
            ${state.liveFetching ? '수집 중...' : '실시간 검색'}
          </button>
        </form>
        <div class="chip-row" style="margin-top:6px;">
          ${['추도예배 순서지', '명절 가정예배 순서지', '분당우리교회 추도예배', '사랑의교회 가정예배']
            .map((q) => `<button class="chip live-kw-chip" data-kw="${esc(q)}">${esc(q)}</button>`)
            .join('')}
        </div>
        ${state.liveSearchStatus ? `<div class="soft" style="font-size:12px;margin-top:6px;">${esc(state.liveSearchStatus)}</div>` : ''}
        ${
          state.liveSearchResults.length > 0
            ? `
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
            ${state.liveSearchResults
              .map(
                (item, idx) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:9px;background:var(--surface);border:1px solid var(--border);">
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(item.title)}</div>
                  <div class="soft" style="font-size:11px;">✅ ${esc(item.denomination || '대한예수교장로회(합동)')} · ${esc(item.source)}</div>
                </div>
                <button class="btn btn-sm btn-primary" data-fetch-result="${idx}">검증 후 가져오기</button>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }
      </div>

      <div style="margin-bottom:14px;padding-top:12px;border-top:1px solid var(--border);">
        <label style="font-size:12.5px;font-weight:700;display:block;margin-bottom:6px;">2) 합동 소속 교회 홈페이지/JSON URL 직접 수집 (자동 교단 검증)</label>
        <form id="live-url-form" style="display:flex;gap:8px;">
          <input class="input" id="live-url-input" placeholder="https://www.woorichurch.org/... 또는 대한예수교장로회(합동) 표기 페이지 URL" />
          <button class="btn btn-primary" type="submit" ${state.liveFetching ? 'disabled' : ''}>검증·수집</button>
        </form>
      </div>

      <div style="padding-top:12px;border-top:1px solid var(--border);">
        <label style="font-size:12.5px;font-weight:700;display:block;margin-bottom:6px;">3) 예배순서지 텍스트 붙여넣기 → 교단 검증 및 자동 구조화</label>
        <textarea class="textarea" id="paste-order-text" placeholder="예:&#10;[대한예수교장로회(합동) 분당우리교회] 어머니 3주기 추도예배 순서지&#10;1. 묵도: 다같이&#10;2. 사도신경&#10;3. 찬송 491장 저 높은 곳을 향하여&#10;4. 대표기도: 장남&#10;5. 성경봉독: 시편 23편 1-6절&#10;6. 말씀 및 회고&#10;7. 주기도문"></textarea>
        <div style="margin-top:8px;display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" id="btn-parse-pasted">✨ 교단 검증 후 파싱·저장</button>
        </div>
      </div>
    </div>
  `
    : '';

  return `
    <div class="card no-print">
      <div class="section-header">
        <div>
          <h1 class="section-title">예배순서지 (추도 · 명절 · 가정예배)</h1>
          <div class="soft" style="font-size:12px;">대한예수교장로회(합동) 검증 실시간 수집 · 교회 공용 배포 · 본문 성경·찬송 연동</div>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-open-importer">🌐 온라인 실시간 가져오기</button>
      </div>
      <div class="chip-row" style="margin-bottom:10px;">
        ${categories
          .map(
            (cat) =>
              `<button class="chip ${state.worshipCategory === cat ? 'active' : ''}" data-w-cat="${cat}">${
                cat === 'ALL' ? '전체' : cat
              }</button>`
          )
          .join('')}
      </div>
      <div class="chip-row">
        ${filteredOrders
          .map(
            (o) => `
          <button class="chip ${activeOrder && o.id === activeOrder.id ? 'active' : ''}" data-order-id="${esc(o.id)}">
            ${o.isShared ? '🏛️ ' : o.ownerId ? '☁️ ' : ''}${o.isLiveFetched ? '🌐 ' : ''}${esc(o.title)}
          </button>
        `
          )
          .join('')}
      </div>
    </div>

    ${liveImporterHtml}

    ${
      activeOrder
        ? `
      <div class="card no-print" style="padding:14px 16px;">
        <div class="section-header" style="margin-bottom:8px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--primary);">✏️ 예배 정보 맞춤 설정</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-primary" id="btn-save-order-cloud">💾 내 계정에 저장</button>
            ${
              cloud.isAdmin()
                ? '<button class="btn btn-sm btn-accent" id="btn-publish-shared-order">📢 공용 순서지 배포</button>'
                : ''
            }
          </div>
        </div>
        <div class="meta-grid">
          <div>
            <label class="soft" style="font-size:11px;">고인 / 대상</label>
            <input class="input" data-meta-field="honoree" value="${esc(activeMeta.honoree || '')}" maxlength="120" />
          </div>
          <div>
            <label class="soft" style="font-size:11px;">예배 명칭</label>
            <input class="input" data-meta-field="occasion" value="${esc(activeMeta.occasion || '')}" maxlength="120" />
          </div>
          <div>
            <label class="soft" style="font-size:11px;">인도자</label>
            <input class="input" data-meta-field="leader" value="${esc(activeMeta.leader || '')}" maxlength="120" />
          </div>
          <div>
            <label class="soft" style="font-size:11px;">대표기도자</label>
            <input class="input" data-meta-field="prayerPerson" value="${esc(activeMeta.prayerPerson || '')}" maxlength="120" />
          </div>
        </div>
      </div>

      <article class="card">
        <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:14px;border-bottom:1px solid var(--border);">
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="badge badge-accent">${esc(activeOrder.category)}</span>
              <span class="badge badge-success">✅ ${esc(activeOrder.denomination || '대한예수교장로회(합동)')} 검증됨</span>
              ${isShared ? '<span class="badge badge-accent">🏛️ 교회 공용 순서지</span>' : ''}
              ${activeOrder.isLiveFetched ? '<span class="badge">🌐 온라인 실시간 수집</span>' : '<span class="badge">표준 예식</span>'}
              ${isOwnedPersonal ? '<span class="badge">☁️ 내 저장 순서지</span>' : ''}
            </div>
            <h2 style="font-size:20px;font-weight:700;">${esc(activeOrder.title)}</h2>
            <div class="muted" style="font-size:13px;margin-top:3px;">${esc(activeOrder.subtitle || '')}</div>
            <div class="soft" style="font-size:11.5px;margin-top:4px;">
              출처: ${esc(activeOrder.sourceName)}${activeOrder.verificationEvidence ? ` · ${esc(activeOrder.verificationEvidence)}` : ''} · 동기화: ${new Date(activeOrder.syncedAt).toLocaleString('ko-KR')}
            </div>
          </div>
          <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm" id="btn-order-bm">${isBm ? '🔖 저장됨' : '🔖 북마크'}</button>
            <button class="btn btn-sm" id="btn-order-copy">📋 순서지 복사</button>
            <button class="btn btn-sm" id="btn-order-print">🖨 인쇄</button>
            ${isOwnedPersonal ? '<button class="btn btn-sm" style="color:var(--danger);" id="btn-order-delete">삭제</button>' : ''}
            ${isShared && cloud.isAdmin() ? '<button class="btn btn-sm" style="color:var(--danger);" id="btn-shared-order-delete">공용 삭제</button>' : ''}
          </div>
        </div>

        <div>
          ${(activeOrder.steps || [])
            .map(
              (s) => `
            <div class="liturgy-step">
              <div class="liturgy-num">${s.order}</div>
              <div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;">
                  <div>
                    <span class="badge" style="margin-right:6px;">${esc(s.type)}</span>
                    <strong style="font-size:15px;">${esc(interpolateMeta(s.title, activeMeta))}</strong>
                  </div>
                  <span class="soft" style="font-size:12px;">담당: ${esc(interpolateMeta(s.leader, activeMeta))}</span>
                </div>
                <div class="liturgy-content scripture-font" style="font-size:15px;">${esc(interpolateMeta(s.content, activeMeta))}</div>
                <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  ${
                    s.bibleRef && state.chapters[s.bibleRef.chapterKey]
                      ? `<button class="btn btn-sm btn-accent" data-jump-bible="${esc(s.bibleRef.chapterKey)}">📖 ${esc(s.bibleRef.label)} 바로 읽기 →</button>`
                      : ''
                  }
                  ${
                    s.hymnNumber && HYMNS.some((h) => h.number === s.hymnNumber)
                      ? `<button class="btn btn-sm btn-accent" data-jump-hymn="${s.hymnNumber}">🎵 찬송가 ${s.hymnNumber}장 가사·반주 →</button>`
                      : ''
                  }
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </article>
    `
        : ''
    }
  `;
}

/* ==================== TAB 6: HYMNS (HYBRID 1~645 CATALOG + YOUTUBE + PIANO SHEET) ==================== */
function renderHymnCatalogListHtml() {
  const query = state.hymnSearchQuery.trim();
  const allEntries = getAllHymnEntries();
  let list = [];
  let summaryLabel = '';

  if (query) {
    const hits = searchHymnCatalog(query, { limit: 80 });
    list = hits
      .map((r) => r.entry)
      .filter((e) => {
        if (state.hymnFilterMode === 'builtin') return e.hasBuiltInScore;
        if (state.hymnFilterMode === 'linked') return Boolean(cloud.getHymnLink(e.number));
        return true;
      });
    summaryLabel = `"${query}" 검색 결과 ${list.length}곡`;
  } else if (state.hymnFilterMode === 'builtin') {
    list = allEntries.filter((e) => e.hasBuiltInScore);
    summaryLabel = `악보·피아노 내장 찬송가 ${list.length}곡 (Public Domain)`;
  } else if (state.hymnFilterMode === 'linked') {
    list = allEntries.filter((e) => Boolean(cloud.getHymnLink(e.number)));
    summaryLabel = `관리자 공식 영상 연결 ${list.length}곡`;
  } else {
    const range = HYMN_RANGES[state.hymnRangeIdx] || HYMN_RANGES[0];
    list = allEntries.filter((e) => e.number >= range.min && e.number <= range.max);
    summaryLabel = `새찬송가 ${range.label}장 (${list.length}곡)`;
  }

  if (list.length === 0) {
    return `
      <div class="soft" style="font-size:13px;padding:14px 6px;text-align:center;">
        ${
          state.hymnFilterMode === 'linked' && !query
            ? '아직 관리자가 연결한 공식 YouTube 영상이 없습니다. 전체 645곡에서 찬송가를 선택해 YouTube 검색 링크로 바로 감상할 수 있습니다.'
            : '일치하는 찬송가가 없습니다. 장수(예: 305, 통일405)나 제목·초성으로 다시 검색해 보세요.'
        }
      </div>
    `;
  }

  return `
    <div class="soft" style="font-size:12px;margin:2px 0 8px 2px;">${esc(summaryLabel)}</div>
    <div class="hymn-list-scroll">
      <div class="hymn-catalog-grid">
        ${list
          .map((e) => {
            const isActive = !state.customAbcHymn && e.number === state.activeHymnNumber;
            const hasLink = Boolean(cloud.getHymnLink(e.number));
            const icons = `${e.hasBuiltInScore ? '🎹' : ''}${hasLink ? '▶' : ''}`;
            return `
              <button class="hymn-item-btn ${isActive ? 'active' : ''}" data-hymn-num="${e.number}" title="새찬송가 ${e.number}장 ${esc(e.title)}">
                <div style="min-width:0;flex:1;">
                  <div class="hymn-item-title">${e.number}장 ${esc(e.title)}</div>
                  <div class="hymn-item-meta">${e.oldNumber ? `통일 ${e.oldNumber}장 · ` : ''}${esc(e.category)}</div>
                </div>
                ${icons ? `<span style="font-size:12px;flex-shrink:0;" title="${e.hasBuiltInScore ? '4성부 악보·피아노 내장' : ''}${hasLink ? ' 공식 영상 연결됨' : ''}">${icons}</span>` : ''}
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderHymns() {
  const indexStatus = getHymnIndexStatus();
  const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
  const builtInHymn = entry.builtIn || null;
  const scoreData = state.customAbcHymn
    ? { tune: '사용자 불러온 ABC 악보 (OpenHymnal 호환)', abc: state.customAbcHymn.abc, meter: '' }
    : getHymnScore(entry.number);
  const hasBuiltInOrCustomScore = Boolean(scoreData?.abc);

  const activePlayId = state.customAbcHymn ? 'custom-abc' : entry.number;
  const isPlaying = state.playingHymnNumber === activePlayId;
  const isBm = !state.customAbcHymn && cloud.isBookmarked(`hymn:${entry.number}`);
  const linkedVideo = !state.customAbcHymn ? cloud.getHymnLink(entry.number) : null;
  const embedUrl = linkedVideo ? buildYoutubeEmbedUrl(linkedVideo.youtubeId) : null;
  const watchUrl = linkedVideo ? buildYoutubeWatchUrl(linkedVideo.youtubeId) : null;
  const linkedCount = cloud.getHymnLinkCount();

  const displayTitle = state.customAbcHymn
    ? state.customAbcHymn.title
    : `새찬송가 ${entry.number}장. ${entry.title}`;
  const tempoPct = Math.round(state.hymnTempoScale * 100);
  const transposeLabel =
    state.hymnTranspose === 0
      ? '원키'
      : state.hymnTranspose > 0
      ? `+${state.hymnTranspose} 반음`
      : `${state.hymnTranspose} 반음`;

  const ytSheetUrl = buildYoutubeSearchUrl(entry, 'sheet_piano');
  const ytMrUrl = buildYoutubeSearchUrl(entry, 'piano_mr');
  const ytWorshipUrl = buildYoutubeSearchUrl(entry, 'lyrics_worship');

  return `
      <div class="card no-print">
        <div class="section-header">
          <div>
            <h1 class="section-title">🎵 21세기 새찬송가 (${indexStatus.count}곡)</h1>
            <div class="soft" style="font-size:12px;">
              1~645장 전체 색인 · YouTube 악보/반주 연동 · 퍼블릭 도메인 ${HYMNS.length}곡 4성부 악보/피아노 내장
            </div>
          </div>
          <button class="btn btn-sm btn-accent" id="btn-toggle-abc-importer">🎼 무료 ABC 악보 불러오기</button>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <input
            class="input"
            id="hymn-search-input"
            value="${esc(state.hymnSearchQuery)}"
            placeholder="장수(305), 통일찬송가(통일405), 제목·초성·오타 검색 (예: 나같은, ㄴㄱㅇ, 은혜)"
            autocomplete="off"
          />
          <button class="btn" id="btn-clear-hymn-search" style="${state.hymnSearchQuery ? '' : 'display:none;'}">지우기</button>
        </div>

        <div class="chip-row" style="margin-bottom:8px;">
          <button class="chip ${state.hymnFilterMode === 'all' ? 'active' : ''}" data-hymn-filter="all">전체 (${indexStatus.count})</button>
          <button class="chip ${state.hymnFilterMode === 'builtin' ? 'active' : ''}" data-hymn-filter="builtin">🎹 악보·피아노 내장 (${HYMNS.length})</button>
          <button class="chip ${state.hymnFilterMode === 'linked' ? 'active' : ''}" data-hymn-filter="linked">▶ 공식 영상 연결 (${linkedCount})</button>
        </div>

        ${
          state.hymnFilterMode === 'all' && !state.hymnSearchQuery.trim()
            ? `
          <div class="chip-row" style="margin-bottom:8px;">
            ${HYMN_RANGES.map(
              (r, idx) =>
                `<button class="chip ${state.hymnRangeIdx === idx ? 'active' : ''}" data-hymn-range="${idx}">${r.label}장</button>`
            ).join('')}
          </div>
        `
            : ''
        }

        <div id="hymn-list-results">${renderHymnCatalogListHtml()}</div>
      </div>

      ${
        state.showAbcImporter
          ? `
        <div class="card no-print" style="background:var(--surface-subtle);">
          <div class="section-header">
            <span class="section-title">🎼 OpenHymnal 등 무료 공개 ABC 악보 불러오기</span>
            <button class="btn btn-sm" id="btn-close-abc-importer">닫기 ✕</button>
          </div>
          <p class="muted" style="font-size:12.5px;margin-bottom:8px;">
            <a href="https://openhymnal.org/" target="_blank" rel="noopener noreferrer" style="color:var(--primary);font-weight:600;">The Open Hymnal Project</a> 등의 퍼블릭 도메인 <code>.abc</code> 악보 파일을 열거나 텍스트를 붙여넣으면 즉시 대보표 악보로 표시하고 피아노 반주로 재생합니다.
          </p>
          <div style="margin-bottom:8px;">
            <label class="btn btn-sm" style="cursor:pointer;">
              📂 .abc 파일 선택
              <input type="file" id="input-abc-file" accept=".abc,.txt" style="display:none;" />
            </label>
          </div>
          <textarea class="textarea" id="textarea-abc-input" placeholder="X:1&#10;T:Amazing Grace&#10;M:3/4&#10;L:1/4&#10;K:G&#10;D | G2 B/G/ | B2 A | G2 E | D2 D |"></textarea>
          <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px;">
            ${state.customAbcHymn ? '<button class="btn btn-sm" id="btn-reset-abc">기본 찬송가로 돌아가기</button>' : ''}
            <button class="btn btn-sm btn-primary" id="btn-apply-abc">악보 표시 및 피아노 준비</button>
          </div>
        </div>
      `
          : ''
      }

      <article class="card">
        <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid var(--border);">
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
              ${
                state.customAbcHymn
                  ? '<span class="badge badge-success">🎼 불러온 ABC 악보</span>'
                  : `
                    <span class="badge badge-accent">${esc(entry.category)}${builtInHymn?.key ? ` · ${esc(builtInHymn.key)}` : ''}</span>
                    ${entry.oldNumber ? `<span class="badge">통일 ${entry.oldNumber}장</span>` : ''}
                    ${hasBuiltInOrCustomScore ? '<span class="badge badge-success">🎹 4성부 악보·피아노 내장</span>' : ''}
                    ${embedUrl ? '<span class="badge badge-accent">▶ 공식 영상 연결됨</span>' : ''}
                  `
              }
            </div>
            <h2 style="font-size:20px;font-weight:700;">${esc(displayTitle)}</h2>
            ${
              scoreData?.tune || builtInHymn?.enTitle
                ? `<div class="soft" style="font-size:12px;margin-top:2px;">${esc(scoreData?.tune || builtInHymn?.enTitle || '')}</div>`
                : ''
            }
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${
              hasBuiltInOrCustomScore
                ? `<button class="btn ${isPlaying ? 'btn-accent' : 'btn-primary'}" id="btn-play-hymn">
                    ${isPlaying ? '⏹ 피아노 정지' : '🎹 피아노 반주 재생'}
                  </button>`
                : ''
            }
            ${!state.customAbcHymn ? `<button class="btn" id="btn-hymn-bm">${isBm ? '🔖 저장됨' : '🔖 북마크'}</button>` : ''}
            ${hasBuiltInOrCustomScore ? `<button class="btn btn-sm" id="btn-print-sheet">🖨 악보 인쇄</button>` : ''}
          </div>
        </div>

        ${
          !state.customAbcHymn
            ? `
          <!-- External YouTube Search Redirects & Official Korean Hymnal Society Link -->
          <div class="hymn-redirect-box no-print">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
              <strong style="font-size:13.5px;">📺 YouTube 악보 · 가사 · 피아노 반주 바로가기</strong>
              <span class="badge">1~645장 전체 지원</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:7px;">
              <a class="btn btn-sm btn-primary" href="${esc(ytSheetUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                ▶ YouTube 악보·피아노 검색 ↗
              </a>
              <a class="btn btn-sm" href="${esc(ytMrUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                🎹 YouTube 피아노 반주(MR) ↗
              </a>
              <a class="btn btn-sm" href="${esc(ytWorshipUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                🎶 찬양·가사 영상 검색 ↗
              </a>
              <a class="btn btn-sm" href="${esc(OFFICIAL_HYMN_KOREA_URL)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                🏛️ 한국찬송가공회 공식 듣기 ↗
              </a>
            </div>
            <div class="soft" style="font-size:11.5px;margin-top:8px;line-height:1.5;">
              (재)한국찬송가공회 저작권 보호를 위해 새찬송가 가사·악보를 무단 복제하지 않고 공식 페이지 및 YouTube 검색으로 안전하게 연결합니다.
            </div>
          </div>

          ${
            embedUrl
              ? `
            <!-- Admin-curated Official YouTube Privacy-Enhanced Embed -->
            <div class="no-print" style="margin:12px 0;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:14px;">▶ 공식 승인 YouTube 영상</strong>
                  <span class="badge badge-success">${esc(linkedVideo.channelName)}</span>
                </div>
                ${
                  watchUrl
                    ? `<a class="btn btn-sm" href="${esc(watchUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">YouTube에서 크게 보기 ↗</a>`
                    : ''
                }
              </div>
              ${linkedVideo.videoTitle ? `<div class="muted" style="font-size:12.5px;margin-top:4px;">${esc(linkedVideo.videoTitle)}</div>` : ''}
              <div class="yt-embed-wrap">
                <iframe
                  src="${esc(embedUrl)}"
                  title="${esc(linkedVideo.videoTitle || displayTitle)}"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  referrerpolicy="strict-origin-when-cross-origin"
                  allowfullscreen
                ></iframe>
              </div>
              <div class="soft" style="font-size:11.5px;margin-top:6px;">
                🛡️ 저작권 확인 메모: ${esc(linkedVideo.licenseNote)}
              </div>
            </div>
          `
              : ''
          }

          ${
            cloud.isAdmin()
              ? `
            <!-- Admin-Only Official YouTube Link Manager -->
            <div class="no-print" style="margin:12px 0;padding:11px 13px;border-radius:10px;border:1px dashed var(--border);background:var(--bg);">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:12.5px;font-weight:700;">🛡️ 관리자 전용: 이 찬송가(${entry.number}장)에 공식 승인 YouTube 영상 연결</span>
                <button class="btn btn-sm" id="btn-toggle-hymn-link-form">
                  ${state.showHymnLinkForm ? '닫기 ✕' : linkedVideo ? '공식 영상 수정/삭제' : '+ 공식 영상 연결'}
                </button>
              </div>
              ${
                state.showHymnLinkForm
                  ? `
                <form id="hymn-link-form" style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
                  <div class="soft" style="font-size:11.5px;line-height:1.5;">
                    공식 채널(교회 자체 제작, 한국찬송가공회 허락 채널, 퍼블릭 도메인 연주 등) 영상만 등록해 주세요. 등록 시 승인된 모든 사용자에게 앱 내 플레이어로 공유됩니다.
                  </div>
                  <div>
                    <label class="soft" style="font-size:11.5px;">YouTube URL 또는 11자리 영상 ID *</label>
                    <input class="input" id="input-hymn-yt-url" value="${esc(linkedVideo ? `https://www.youtube.com/watch?v=${linkedVideo.youtubeId}` : '')}" placeholder="예: https://www.youtube.com/watch?v=dQw4w9WgXcQ 또는 youtu.be/..." required />
                  </div>
                  <div class="meta-grid">
                    <div>
                      <label class="soft" style="font-size:11.5px;">공식 채널 / 출처명 *</label>
                      <input class="input" id="input-hymn-yt-channel" maxlength="100" value="${esc(linkedVideo?.channelName || '')}" placeholder="예: 대한예수교장로회 OO교회 찬양대" required />
                    </div>
                    <div>
                      <label class="soft" style="font-size:11.5px;">영상 제목 (선택)</label>
                      <input class="input" id="input-hymn-yt-title" maxlength="160" value="${esc(linkedVideo?.videoTitle || '')}" placeholder="예: 새찬송가 ${entry.number}장 4성부 피아노 반주" />
                    </div>
                  </div>
                  <div>
                    <label class="soft" style="font-size:11.5px;">저작권·공식 채널 확인 메모 *</label>
                    <input class="input" id="input-hymn-yt-license" maxlength="240" value="${esc(linkedVideo?.licenseNote || '')}" placeholder="예: 본 교회 자체 연주/녹음 영상 또는 저작권 허락 공식 채널 확인" required />
                  </div>
                  <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:2px;">
                    ${linkedVideo ? '<button class="btn btn-sm" type="button" id="btn-delete-hymn-link" style="color:var(--danger);">연결 해제</button>' : ''}
                    <button class="btn btn-sm btn-primary" type="submit">공식 영상 저장</button>
                  </div>
                </form>
              `
                  : ''
              }
            </div>
          `
              : ''
          }
        `
            : ''
        }

        ${
          hasBuiltInOrCustomScore
            ? `
          <!-- Piano Accompaniment Control Bar -->
          <div class="piano-bar no-print">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="soft" style="font-size:12px;font-weight:700;">따라부르기 모드:</span>
              ${[
                ['melodyLead', '🎤 멜로디 강조 (따라부르기)'],
                ['melodyOnly', '🎵 주선율만 (음정 익히기)'],
                ['chord', '🎹 4성부 반주 + 멜로디'],
                ['arpeggio', '✨ 아르페지오 + 멜로디']
              ]
                .map(
                  ([id, lbl]) =>
                    `<button class="chip ${state.hymnPianoStyle === id ? 'active' : ''}" data-piano-style="${id}">${lbl}</button>`
                )
                .join('')}
            </div>

            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-left:auto;">
              <div style="display:flex;align-items:center;gap:4px;">
                <span class="soft" style="font-size:12px;">조옮김:</span>
                <button class="btn btn-sm" id="btn-trans-down">-1</button>
                <span class="badge" style="min-width:56px;justify-content:center;">${transposeLabel}</span>
                <button class="btn btn-sm" id="btn-trans-up">+1</button>
              </div>
              <div style="display:flex;align-items:center;gap:4px;">
                <span class="soft" style="font-size:12px;">템포:</span>
                <button class="btn btn-sm" id="btn-tempo-down">느리게</button>
                <span class="badge" style="min-width:44px;justify-content:center;">${tempoPct}%</span>
                <button class="btn btn-sm" id="btn-tempo-up">빠르게</button>
              </div>
            </div>

            <div style="width:100%;">
              <div style="display:flex;justify-content:space-between;font-size:11px;" class="soft">
                <span id="piano-status-text">${
                  isPlaying
                    ? state.hymnPianoStyle === 'melodyOnly'
                      ? '🎵 따라부르는 주선율(소프라노 멜로디)만 또렷하게 재생 중...'
                      : '🎤 따라부르기 쉬운 주선율 강조 피아노 반주 재생 중...'
                    : '사람이 따라부르기 쉽도록 주선율(소프라노 멜로디)을 또렷하게 앞세워 연주합니다'
                }</span>
                <span id="piano-time-text">0:00 / 0:00</span>
              </div>
              <div class="piano-progress-track">
                <div class="piano-progress-fill" id="piano-progress-fill"></div>
              </div>
            </div>
          </div>

          <!-- View Mode Tabs -->
          <div class="chip-row no-print" style="margin-bottom:12px;">
            <button class="chip ${state.hymnViewMode === 'both' ? 'active' : ''}" data-hymn-view="both">🎼 악보 + 가사</button>
            <button class="chip ${state.hymnViewMode === 'sheet' ? 'active' : ''}" data-hymn-view="sheet">🎼 악보만 크게</button>
            <button class="chip ${state.hymnViewMode === 'lyrics' ? 'active' : ''}" data-hymn-view="lyrics">📝 가사만</button>
          </div>

          ${
            state.hymnViewMode !== 'lyrics'
              ? `
            <div style="margin-bottom:16px;">
              <div class="hymn-sheet-paper" id="hymn-sheet-canvas" aria-label="찬송가 4성부 피아노 악보"></div>
            </div>
          `
              : ''
          }

          ${
            state.hymnViewMode !== 'sheet' && !state.customAbcHymn && builtInHymn
              ? `
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:14px;">
              ${builtInHymn.lyrics
                .map((stanza) => `<p class="scripture-font" style="white-space:pre-line;">${esc(stanza)}</p>`)
                .join('')}
            </div>
          `
              : ''
          }
        `
            : `
          <div style="padding:16px 14px;border-radius:10px;background:var(--bg);border:1px solid var(--border);margin-top:10px;">
            <div style="font-weight:700;font-size:14px;margin-bottom:4px;">🎼 앱 내 4성부 악보·가사 안내</div>
            <p class="muted" style="font-size:13px;line-height:1.65;">
              이 곡(새찬송가 ${entry.number}장)은 저작권 보호 대상이거나 아직 내장되지 않은 곡입니다.
              위 <strong>YouTube 악보·피아노 검색</strong> 버튼 또는 <strong>한국찬송가공회 공식 듣기</strong>로 바로 악보와 반주를 확인하시거나,
              퍼블릭 도메인 <code>.abc</code> 파일이 있다면 상단의 <strong>🎼 무료 ABC 악보 불러오기</strong>로 직접 악보 표시와 피아노 반주를 재생할 수 있습니다.
            </p>
          </div>
        `
        }
      </article>
  `;
}

/* ==================== TAB 7: ADMIN RBAC MANAGEMENT ==================== */
function renderAdminUsersHtml() {
  const users = cloud.allUsers;
  let filtered = users.filter((u) => state.adminRoleFilter === 'ALL' || u.role === state.adminRoleFilter);
  if (state.adminSearchQuery.trim()) {
    const searchable = filtered.map((u) => ({
      id: u.uid,
      type: 'user',
      title: `${u.displayName || ''} ${u.churchName || ''}`,
      subtitle: u.email || '',
      body: `${u.requestNote || ''} ${u.role || ''}`,
      tags: [u.role],
      raw: u
    }));
    filtered = fuzzySearchItems(searchable, state.adminSearchQuery, { limit: 100 }).map((r) => r.item.raw);
  }

  if (filtered.length === 0) {
    return `
      <div class="card" style="text-align:center;padding:30px 20px;">
        <div style="font-weight:700;margin-bottom:4px;">표시할 사용자 계정이 없습니다.</div>
        <div class="soft" style="font-size:13px;">새 사용자가 Google 로그인하면 자동으로 승인 대기 목록에 등록됩니다.</div>
      </div>
    `;
  }

  return filtered
    .map((u) => {
      const isSelf = u.uid === cloud.user?.uid;
      return `
        <div class="card">
          <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <strong style="font-size:15.5px;">${esc(u.displayName || '이름 없음')}</strong>
                ${renderRoleBadge(u.role)}
                ${isSelf ? '<span class="badge">본인</span>' : ''}
              </div>
              <div class="muted" style="font-size:13px;">${esc(u.email)}</div>
              ${u.churchName ? `<div style="font-size:13px;margin-top:4px;">⛪ 소속 교회: <strong>${esc(u.churchName)}</strong></div>` : ''}
              ${u.requestNote ? `<div style="margin-top:6px;padding:8px 10px;border-radius:8px;background:var(--surface-subtle);font-size:13px;color:var(--ink-muted);">💬 ${esc(u.requestNote)}</div>` : ''}
              <div class="soft" style="font-size:11.5px;margin-top:6px;">
                가입일: ${u.createdAt ? new Date(u.createdAt).toLocaleString('ko-KR') : '-'}
                ${u.approvedAt ? ` · 처리일: ${new Date(u.approvedAt).toLocaleString('ko-KR')}` : ''}
              </div>
            </div>
            ${
              isSelf
                ? ''
                : `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${u.role !== 'approved' ? `<button class="btn btn-sm btn-primary" data-set-role="approved" data-uid="${esc(u.uid)}">✅ 승인</button>` : ''}
                ${u.role !== 'pending' ? `<button class="btn btn-sm" data-set-role="pending" data-uid="${esc(u.uid)}">⏸ 대기 전환</button>` : ''}
                ${u.role !== 'rejected' ? `<button class="btn btn-sm" style="color:var(--danger);" data-set-role="rejected" data-uid="${esc(u.uid)}">⛔ 거절</button>` : ''}
                <button class="btn btn-sm" style="color:var(--danger);" data-del-user="${esc(u.uid)}">삭제</button>
              </div>
            `
            }
          </div>
        </div>
      `;
    })
    .join('');
}

function renderAdmin() {
  if (!cloud.isAdmin()) {
    return `
      <div class="card" style="text-align:center;padding:36px 20px;">
        <div style="font-size:32px;margin-bottom:8px;">🔒</div>
        <div style="font-weight:700;margin-bottom:4px;">관리자 전용 메뉴입니다</div>
        <div class="soft" style="font-size:13px;">관리자 계정으로 로그인해야 사용자 승인 관리 화면에 접근할 수 있습니다.</div>
      </div>
    `;
  }

  const users = cloud.allUsers;
  const counts = {
    all: users.length,
    pending: users.filter((u) => u.role === 'pending').length,
    approved: users.filter((u) => u.role === 'approved').length,
    rejected: users.filter((u) => u.role === 'rejected').length,
    admin: users.filter((u) => u.role === 'admin').length
  };

  return `
    <div class="card">
      <div class="section-header">
        <div>
          <h1 class="section-title">🛡️ 권한 관리 (관리자 / 승인된 사용자)</h1>
          <div class="soft" style="font-size:12px;">신규 가입자의 사용 승인을 검토하고 권한을 부여하거나 회수합니다.</div>
        </div>
        <span class="badge badge-accent">관리자 전용</span>
      </div>

      <div class="quick-grid" style="margin-bottom:14px;">
        <div class="quick-tile" style="cursor:default;">
          <div class="soft" style="font-size:12px;">전체 계정</div>
          <div style="font-size:20px;font-weight:700;margin-top:2px;">${counts.all}</div>
        </div>
        <div class="quick-tile" style="cursor:default;">
          <div class="soft" style="font-size:12px;">⏳ 승인 대기</div>
          <div style="font-size:20px;font-weight:700;color:var(--accent);margin-top:2px;">${counts.pending}</div>
        </div>
        <div class="quick-tile" style="cursor:default;">
          <div class="soft" style="font-size:12px;">✅ 승인된 사용자</div>
          <div style="font-size:20px;font-weight:700;color:var(--success);margin-top:2px;">${counts.approved}</div>
        </div>
        <div class="quick-tile" style="cursor:default;">
          <div class="soft" style="font-size:12px;">🏛️ 공용 순서지</div>
          <div style="font-size:20px;font-weight:700;margin-top:2px;">${cloud.sharedOrders.length}</div>
        </div>
      </div>

      <input
        class="input"
        id="admin-user-search"
        value="${esc(state.adminSearchQuery)}"
        placeholder="이름, 이메일, 소속 교회명, 요청 메모 Fuzzy 검색..."
        style="margin-bottom:10px;"
        autocomplete="off"
      />

      <div class="chip-row">
        <button class="chip ${state.adminRoleFilter === 'ALL' ? 'active' : ''}" data-admin-filter="ALL">전체 (${counts.all})</button>
        <button class="chip ${state.adminRoleFilter === 'pending' ? 'active' : ''}" data-admin-filter="pending">⏳ 승인 대기 (${counts.pending})</button>
        <button class="chip ${state.adminRoleFilter === 'approved' ? 'active' : ''}" data-admin-filter="approved">✅ 승인된 사용자 (${counts.approved})</button>
        <button class="chip ${state.adminRoleFilter === 'rejected' ? 'active' : ''}" data-admin-filter="rejected">⛔ 거절됨 (${counts.rejected})</button>
        <button class="chip ${state.adminRoleFilter === 'admin' ? 'active' : ''}" data-admin-filter="admin">🛡️ 관리자 (${counts.admin})</button>
      </div>
    </div>

    <div id="admin-user-results">${renderAdminUsersHtml()}</div>

    <div class="card">
      <div class="section-header">
        <span class="section-title">🏛️ 교회 공용 예배순서지 (${cloud.sharedOrders.length})</span>
        <button class="btn btn-sm btn-primary" id="btn-admin-goto-worship">예배순서지 탭에서 배포 →</button>
      </div>
      <p class="soft" style="font-size:13px;">
        예배순서지 탭에서 검증된 대한예수교장로회(합동) 순서지의 <strong>"📢 공용 순서지 배포"</strong> 버튼을 누르면 모든 승인된 사용자에게 실시간으로 배포됩니다.
      </p>
    </div>
  `;
}

/* ==================== MODALS ==================== */
function openApprovalRequestModal() {
  if (!cloud.user) return;
  const profile = cloud.userProfile || {};
  const container = document.getElementById('modal-container');
  container.innerHTML = `
    <div class="modal-backdrop" id="appr-modal-bg">
      <div class="modal-card">
        <div class="section-header">
          <span class="section-title">⏳ 사용 승인 요청 정보</span>
          <button class="btn btn-sm" id="appr-modal-close">닫기</button>
        </div>
        <p class="muted" style="font-size:13px;margin-bottom:12px;">
          관리자 승인 후 북마크·형광펜·예배순서지 저장 기능을 사용할 수 있습니다. 소속 교회와 안내 메모를 입력해 주세요.
        </p>
        <form id="modal-approval-form" style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label class="soft" style="font-size:11.5px;">이름 / 표시명</label>
            <input class="input" id="m-appr-name" maxlength="80" value="${esc(profile.displayName || cloud.user.displayName || '')}" required />
          </div>
          <div>
            <label class="soft" style="font-size:11.5px;">소속 교회</label>
            <input class="input" id="m-appr-church" maxlength="100" value="${esc(profile.churchName || '')}" placeholder="예: 대한예수교장로회 합동 OO교회" />
          </div>
          <div>
            <label class="soft" style="font-size:11.5px;">요청 메모</label>
            <textarea class="textarea" id="m-appr-note" maxlength="300" placeholder="직분 또는 확인 메모를 남겨 주세요...">${esc(profile.requestNote || '')}</textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
            <button class="btn btn-primary" type="submit">요청 정보 저장</button>
          </div>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#appr-modal-close').onclick = () => (container.innerHTML = '');
  container.querySelector('#appr-modal-bg').onclick = (e) => {
    if (e.target.id === 'appr-modal-bg') container.innerHTML = '';
  };
  container.querySelector('#modal-approval-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await cloud.updateOwnApprovalRequest({
        displayName: container.querySelector('#m-appr-name').value,
        churchName: container.querySelector('#m-appr-church').value,
        requestNote: container.querySelector('#m-appr-note').value
      });
      container.innerHTML = '';
      showToast('승인 요청 정보가 저장되었습니다. 관리자 승인을 기다려 주세요.');
    } catch {
      showToast('승인 요청 정보 저장 중 오류가 발생했습니다.');
    }
  };
}

function openBookmarkModal(entry) {
  const existing = cloud.getBookmarkByRefKey(entry.refKey) || {
    ...entry,
    tags: entry.tags || ['위로'],
    note: '',
    color: cloud.getHighlight(entry.refKey) || 'yellow'
  };
  const allTags = cloud.allTags();
  const selectedTags = new Set(existing.tags || []);
  let selectedColor = existing.color || 'yellow';

  const container = document.getElementById('modal-container');
  const drawModal = () => {
    const saveLabel = !auth.currentUser
      ? 'Google 로그인 후 저장'
      : !cloud.isApprovedOrAdmin()
      ? '승인 필요 (요청하기)'
      : '저장하기';

    container.innerHTML = `
      <div class="modal-backdrop" id="bm-modal-bg">
        <div class="modal-card">
          <div class="section-header">
            <span class="section-title">🔖 북마크 · 묵상 메모</span>
            <button class="btn btn-sm" id="bm-modal-close">닫기</button>
          </div>
          <div style="padding:10px 12px;border-radius:10px;background:var(--surface-subtle);margin-bottom:12px;">
            <div style="font-weight:700;font-size:14px;">${esc(existing.title)}</div>
            <div class="scripture-font" style="font-size:14px;margin-top:4px;">${esc(existing.content)}</div>
          </div>

          <div style="margin-bottom:12px;">
            <label class="soft" style="font-size:12px;display:block;margin-bottom:6px;">형광펜 색상</label>
            <div style="display:flex;gap:8px;">
              ${HIGHLIGHT_COLORS.map(
                (c) =>
                  `<button class="color-dot ${selectedColor === c.id ? 'active' : ''}" style="background:${c.hex};" data-modal-color="${c.id}" title="${c.label}"></button>`
              ).join('')}
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <label class="soft" style="font-size:12px;display:block;margin-bottom:6px;">태그 / 폴더</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              ${allTags
                .map(
                  (t) =>
                    `<button class="chip ${selectedTags.has(t) ? 'active' : ''}" data-modal-tag="${esc(t)}">#${esc(t)}</button>`
                )
                .join('')}
            </div>
            <div style="display:flex;gap:6px;">
              <input class="input" id="bm-new-tag" maxlength="30" placeholder="새 태그 추가 (예: 주일설교)" />
              <button class="btn btn-sm" id="bm-add-tag">추가</button>
            </div>
          </div>

          <div style="margin-bottom:14px;">
            <label class="soft" style="font-size:12px;display:block;margin-bottom:6px;">묵상 메모</label>
            <textarea class="textarea" id="bm-note-input" maxlength="2000" placeholder="받은 은혜나 기도 제목을 기록해 보세요...">${esc(existing.note || '')}</textarea>
          </div>

          <div style="display:flex;justify-content:space-between;gap:8px;">
            ${
              cloud.isBookmarked(existing.refKey)
                ? '<button class="btn" style="color:var(--danger);" id="bm-modal-delete">북마크 해제</button>'
                : '<span></span>'
            }
            <button class="btn btn-primary" id="bm-modal-save">${saveLabel}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#bm-modal-close').onclick = () => (container.innerHTML = '');
    container.querySelector('#bm-modal-bg').onclick = (e) => {
      if (e.target.id === 'bm-modal-bg') container.innerHTML = '';
    };
    container.querySelectorAll('[data-modal-color]').forEach((el) => {
      el.onclick = () => {
        selectedColor = el.dataset.modalColor;
        existing.note = container.querySelector('#bm-note-input').value;
        drawModal();
      };
    });
    container.querySelectorAll('[data-modal-tag]').forEach((el) => {
      el.onclick = () => {
        const t = el.dataset.modalTag;
        if (selectedTags.has(t)) selectedTags.delete(t);
        else selectedTags.add(t);
        existing.note = container.querySelector('#bm-note-input').value;
        drawModal();
      };
    });
    container.querySelector('#bm-add-tag').onclick = () => {
      const val = container.querySelector('#bm-new-tag').value.trim().slice(0, 30);
      if (val) {
        if (!allTags.includes(val)) allTags.push(val);
        selectedTags.add(val);
        existing.note = container.querySelector('#bm-note-input').value;
        drawModal();
      }
    };
    const delBtn = container.querySelector('#bm-modal-delete');
    if (delBtn) {
      delBtn.onclick = async () => {
        const user = await ensureApprovedUser();
        if (!user) return;
        try {
          await cloud.removeBookmark(existing.refKey);
          container.innerHTML = '';
          showToast('북마크가 삭제되었습니다.');
        } catch {
          showToast('북마크 삭제 중 오류가 발생했습니다.');
        }
      };
    }
    container.querySelector('#bm-modal-save').onclick = async () => {
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        await cloud.saveBookmark({
          ...existing,
          tags: Array.from(selectedTags),
          note: container.querySelector('#bm-note-input').value.trim(),
          color: selectedColor
        });
        container.innerHTML = '';
        showToast('북마크가 안전하게 저장되었습니다.');
      } catch {
        showToast('북마크 저장 중 오류가 발생했습니다.');
      }
    };
  };
  drawModal();
}

/* ==================== LIVE WORSHIP API CALLS ==================== */
async function performLiveWorshipSearch(query) {
  state.liveSearchQuery = query;
  state.liveFetching = true;
  state.liveSearchStatus = '대한예수교장로회(합동) 온라인 예배순서지를 실시간으로 검색하고 있습니다...';
  render();
  try {
    const res = await fetch(`/api/worship-orders/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    state.liveSearchResults = data.results || [];
    state.liveSearchStatus = data.message || `실시간 검색 완료 (${state.liveSearchResults.length}건)`;
  } catch (err) {
    state.liveSearchStatus = `검색 중 오류가 발생했습니다 (${err.message}). 아래 텍스트 자동 파싱을 이용하세요.`;
  } finally {
    state.liveFetching = false;
    render();
  }
}

async function fetchWorshipOrderFromUrl(url, title = '') {
  state.liveFetching = true;
  state.liveVerificationError = '';
  state.liveSearchStatus = '대한예수교장로회(합동) 소속 여부 확인 및 예배순서지 분석 중...';
  render();
  try {
    const res = await fetch('/api/worship-orders/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, title })
    });
    const data = await res.json();
    if (!res.ok || !data.order) {
      if (res.status === 422) {
        state.liveVerificationError = data.error || '대한예수교장로회(합동) 소속 교회 검증에 실패했습니다.';
        state.liveSearchStatus = '';
        showToast('⛔ 대한예수교장로회(합동) 검증 실패 — 가져오기가 차단되었습니다.');
        return;
      }
      throw new Error(data.error || '가져오기 실패');
    }
    const user = await ensureApprovedUser();
    if (!user) {
      state.liveFetching = false;
      render();
      return;
    }
    const saved = await cloud.saveWorshipOrder(data.order);
    state.activeOrderId = saved.id;
    state.worshipCategory = 'ALL';
    state.showLiveImporter = false;
    state.liveVerificationError = '';
    showToast(`✅ 대한예수교장로회(합동) 검증 완료! "${saved.title}" 순서지를 저장했습니다.`);
  } catch (err) {
    state.liveSearchStatus = err.message;
    showToast('URL 실시간 수집 실패 — 합동 소속 교회 순서지 텍스트를 붙여넣어 파싱할 수 있습니다.');
  } finally {
    state.liveFetching = false;
    render();
  }
}

/* ==================== EVENT WIRING ==================== */
function bindEvents() {
  const bmSignIn = document.getElementById('btn-bm-signin');
  if (bmSignIn) bmSignIn.onclick = () => ensureSignedIn();

  const inlineApprForm = document.getElementById('inline-approval-form');
  if (inlineApprForm) {
    inlineApprForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await cloud.updateOwnApprovalRequest({
          displayName: document.getElementById('appr-name').value,
          churchName: document.getElementById('appr-church').value,
          requestNote: document.getElementById('appr-note').value
        });
        showToast('승인 요청 정보가 저장되었습니다. 관리자 승인 후 바로 이용하실 수 있습니다.');
      } catch {
        showToast('승인 요청 정보 저장 중 오류가 발생했습니다.');
      }
    };
  }

  // Admin events
  const bindAdminUserEvents = (scope = document) => {
    scope.querySelectorAll('[data-set-role]').forEach((el) => {
      el.onclick = async () => {
        const uid = el.dataset.uid;
        const role = el.dataset.setRole;
        try {
          await cloud.setUserRole(uid, role);
          const label = role === 'approved' ? '승인된 사용자' : role === 'rejected' ? '승인 거절' : '승인 대기';
          showToast(`사용자 권한을 "${label}"(으)로 변경했습니다.`);
        } catch {
          showToast('권한 변경 중 오류가 발생했습니다.');
        }
      };
    });
    scope.querySelectorAll('[data-del-user]').forEach((el) => {
      el.onclick = async () => {
        try {
          await cloud.deleteUserRecord(el.dataset.delUser);
          showToast('사용자 기록을 삭제했습니다.');
        } catch {
          showToast('사용자 삭제 중 오류가 발생했습니다.');
        }
      };
    });
  };
  const adminSearch = document.getElementById('admin-user-search');
  if (adminSearch) {
    const updateAdminResults = (value) => {
      state.adminSearchQuery = value;
      const resultsEl = document.getElementById('admin-user-results');
      if (resultsEl) {
        resultsEl.innerHTML = renderAdminUsersHtml();
        bindAdminUserEvents(resultsEl);
      }
    };
    adminSearch.oninput = (e) => updateAdminResults(e.target.value);
    adminSearch.addEventListener('compositionend', (e) => updateAdminResults(e.target.value));
  }
  document.querySelectorAll('[data-admin-filter]').forEach((el) => {
    el.onclick = () => { state.adminRoleFilter = el.dataset.adminFilter; render(); };
  });
  bindAdminUserEvents(document.getElementById('admin-user-results') || document);
  const adminGotoWorship = document.getElementById('btn-admin-goto-worship');
  if (adminGotoWorship) adminGotoWorship.onclick = () => navigateTo({ tab: 'worship' });

  // Today events
  const devNext = document.getElementById('btn-dev-next');
  if (devNext) {
    devNext.onclick = () => {
      state.devotionalIdx = (state.devotionalIdx + 1) % DAILY_DEVOTIONALS.length;
      render();
    };
  }
  const devBm = document.getElementById('btn-dev-bm');
  if (devBm) {
    devBm.onclick = () => {
      const dev = DAILY_DEVOTIONALS[state.devotionalIdx % DAILY_DEVOTIONALS.length];
      openBookmarkModal({
        type: 'devotional',
        refKey: `dev:${dev.id}`,
        chapterKey: dev.chapterKey,
        title: `${dev.verseRef} — ${dev.title}`,
        content: dev.verseText,
        tags: ['위로', '감사']
      });
    };
  }
  const devBible = document.getElementById('btn-dev-open-bible');
  if (devBible) {
    devBible.onclick = () => {
      const dev = DAILY_DEVOTIONALS[state.devotionalIdx % DAILY_DEVOTIONALS.length];
      navigateTo({ tab: 'bible', chapterKey: dev.chapterKey });
    };
  }
  const todayForm = document.getElementById('today-search-form');
  if (todayForm) {
    todayForm.onsubmit = (e) => {
      e.preventDefault();
      state.searchQuery = document.getElementById('today-search-input').value;
      state.tab = 'search';
      render();
    };
  }
  document.querySelectorAll('.quick-fuzzy-chip').forEach((el) => {
    el.onclick = () => {
      state.searchQuery = el.dataset.q;
      state.tab = 'search';
      render();
    };
  });
  document.querySelectorAll('[data-jump-tab]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: el.dataset.jumpTab });
  });

  // Bible events
  const togglePicker = document.getElementById('btn-toggle-picker');
  if (togglePicker) {
    togglePicker.onclick = () => {
      state.showBookPicker = !state.showBookPicker;
      if (state.showBookPicker) state.pickerBookId = parseChapterKey(state.activeChapterKey).bookId;
      render();
    };
  }
  const closePicker = document.getElementById('btn-close-picker');
  if (closePicker) closePicker.onclick = () => { state.showBookPicker = false; render(); };

  const toggleEn = document.getElementById('btn-toggle-en');
  if (toggleEn) {
    toggleEn.onclick = () => {
      state.showEnglish = !state.showEnglish;
      if (state.showEnglish && !isKjvLoaded()) {
        ensureKjvLoaded(() => render()).catch(() => {});
      }
      render();
    };
  }

  const ttsBtn = document.getElementById('btn-tts-toggle');
  if (ttsBtn) {
    ttsBtn.onclick = () => {
      if (audio.speaking) {
        audio.stopSpeech();
        state.speakingVerse = null;
        render();
      } else {
        const ch = getChapterData(state.activeChapterKey, state.customChapters);
        if (!ch.verses.length) return showToast('성경 본문을 불러오는 중입니다.');
        audio.speakScripture(
          ch.verses,
          'ko',
          state.speechRate,
          (vNum) => { state.speakingVerse = vNum; render(); },
          (errMsg) => { state.speakingVerse = null; if (errMsg) showToast(errMsg); render(); }
        );
      }
    };
  }

  const prevKey = getAdjacentChapterKey(state.activeChapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.activeChapterKey, 1);
  const prevCh = document.getElementById('btn-prev-ch');
  if (prevCh) prevCh.onclick = () => { if (prevKey) navigateTo({ tab: 'bible', chapterKey: prevKey }); };
  const nextCh = document.getElementById('btn-next-ch');
  if (nextCh) nextCh.onclick = () => { if (nextKey) navigateTo({ tab: 'bible', chapterKey: nextKey }); };

  document.querySelectorAll('[data-testament]').forEach((el) => {
    el.onclick = () => { state.bookTestamentFilter = el.dataset.testament; render(); };
  });
  document.querySelectorAll('[data-book-id]').forEach((el) => {
    el.onclick = () => {
      const bId = el.dataset.bookId;
      const b = getBook(bId);
      state.pickerBookId = bId;
      if (b.chapters === 1) {
        navigateTo({ tab: 'bible', chapterKey: `${bId}:1` });
      } else {
        render();
      }
    };
  });
  document.querySelectorAll('[data-chapter-key]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: 'bible', chapterKey: el.dataset.chapterKey });
  });
  document.querySelectorAll('[data-verse]').forEach((el) => {
    el.onclick = () => {
      const v = parseInt(el.dataset.verse, 10);
      state.selectedVerse = state.selectedVerse === v ? null : v;
      render();
    };
  });
  document.querySelectorAll('[data-hl-color]').forEach((el) => {
    el.onclick = async () => {
      if (!state.selectedVerse) return;
      const user = await ensureApprovedUser();
      if (!user) return;
      const refKey = `${state.activeChapterKey}:${state.selectedVerse}`;
      try {
        await cloud.setHighlight(refKey, state.activeChapterKey, state.selectedVerse, el.dataset.hlColor || null);
      } catch {
        showToast('형광펜 저장 중 오류가 발생했습니다.');
      }
    };
  });
  const verseBmBtn = document.getElementById('btn-verse-bm');
  if (verseBmBtn && state.selectedVerse) {
    verseBmBtn.onclick = () => {
      const ch = getChapterData(state.activeChapterKey, state.customChapters);
      const book = getBook(ch.bookId);
      const vObj = ch.verses.find((v) => v.v === state.selectedVerse);
      if (!vObj) return;
      openBookmarkModal({
        type: 'bible',
        refKey: `${state.activeChapterKey}:${vObj.v}`,
        chapterKey: state.activeChapterKey,
        verse: vObj.v,
        title: `${book.name} ${ch.chapter}:${vObj.v}`,
        content: vObj.ko
      });
    };
  }
  const verseCopyBtn = document.getElementById('btn-verse-copy');
  if (verseCopyBtn && state.selectedVerse) {
    verseCopyBtn.onclick = () => {
      const ch = getChapterData(state.activeChapterKey, state.customChapters);
      const book = getBook(ch.bookId);
      const vObj = ch.verses.find((v) => v.v === state.selectedVerse);
      if (!vObj) return;
      const text = `"${vObj.ko}" — ${book.name} ${ch.chapter}:${vObj.v}`;
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast('성경 구절이 복사되었습니다.');
    };
  }
  document.querySelectorAll('[data-study-tab]').forEach((el) => {
    el.onclick = () => { state.studyTab = el.dataset.studyTab; render(); };
  });
  const importBibleInput = document.getElementById('input-import-bible');
  if (importBibleInput) {
    importBibleInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed && typeof parsed === 'object') {
          state.customChapters = { ...state.customChapters, ...parsed };
          showToast(`${Object.keys(parsed).length}개 추가 성경 장 데이터를 열었습니다.`);
          render();
        }
      } catch {
        showToast('성경 JSON 형식을 확인해 주세요.');
      }
    };
  }

  // Search events (partial DOM update + 80ms debounce so Korean IME never splits jamo)
  const bindSearchResultEvents = (scope = document) => {
    scope.querySelectorAll('[data-result-idx]').forEach((el) => {
      el.onclick = () => {
        const r = lastSearchResults[parseInt(el.dataset.resultIdx, 10)];
        if (r?.item?.action) navigateTo(r.item.action);
      };
    });
  };
  const fuzzyInput = document.getElementById('fuzzy-search-input');
  const clearSearch = document.getElementById('btn-clear-search');
  const runFuzzySearchUpdate = (value) => {
    state.searchQuery = value;
    if (clearSearch) clearSearch.style.display = value ? '' : 'none';
    const resultsEl = document.getElementById('fuzzy-search-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderSearchResultsHtml();
      bindSearchResultEvents(resultsEl);
    }
  };
  const scheduleFuzzySearchUpdate = (value, immediate = false) => {
    state.searchQuery = value;
    if (clearSearch) clearSearch.style.display = value ? '' : 'none';
    clearTimeout(searchDebounceTimer);
    if (immediate || !value.trim()) {
      runFuzzySearchUpdate(value);
    } else {
      searchDebounceTimer = setTimeout(() => runFuzzySearchUpdate(value), 80);
    }
  };
  if (fuzzyInput) {
    fuzzyInput.oninput = (e) => scheduleFuzzySearchUpdate(e.target.value, false);
    fuzzyInput.addEventListener('compositionend', (e) => scheduleFuzzySearchUpdate(e.target.value, true));
  }
  if (clearSearch) {
    clearSearch.onclick = () => {
      if (fuzzyInput) fuzzyInput.value = '';
      scheduleFuzzySearchUpdate('', true);
      if (fuzzyInput) fuzzyInput.focus();
    };
  }
  document.querySelectorAll('[data-search-cat]').forEach((el) => {
    el.onclick = () => { state.searchCategory = el.dataset.searchCat; render(); };
  });
  document.querySelectorAll('.sample-query-chip').forEach((el) => {
    el.onclick = () => { state.searchQuery = el.dataset.q; render(); };
  });
  bindSearchResultEvents(document.getElementById('fuzzy-search-results') || document);

  // Bookmark events
  const bindBookmarkResultEvents = (scope = document) => {
    const openBookmarkTarget = (refKey) => {
      const entry = cloud.getBookmarkByRefKey(refKey);
      const nav = resolveBookmarkNavigation(entry);
      if (nav?.action) navigateTo(nav.action);
    };
    scope.querySelectorAll('[data-bm-open]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('button')) return;
        openBookmarkTarget(el.dataset.bmOpen);
      };
      el.onkeydown = (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) {
          e.preventDefault();
          openBookmarkTarget(el.dataset.bmOpen);
        }
      };
    });
    scope.querySelectorAll('[data-bm-goto]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        openBookmarkTarget(el.dataset.bmGoto);
      };
    });
    scope.querySelectorAll('[data-bm-edit]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const entry = cloud.getBookmarkByRefKey(el.dataset.bmEdit);
        if (entry) openBookmarkModal(entry);
      };
    });
    scope.querySelectorAll('[data-bm-del]').forEach((el) => {
      el.onclick = async (e) => {
        e.stopPropagation();
        const user = await ensureApprovedUser();
        if (!user) return;
        await cloud.removeBookmark(el.dataset.bmDel);
        showToast('북마크를 삭제했습니다.');
      };
    });
  };
  const bmInput = document.getElementById('bm-search-input');
  if (bmInput) {
    const updateBookmarkResults = (value) => {
      state.bookmarkQuery = value;
      const resultsEl = document.getElementById('bm-search-results');
      if (resultsEl) {
        resultsEl.innerHTML = renderBookmarkResultsHtml();
        bindBookmarkResultEvents(resultsEl);
      }
    };
    bmInput.oninput = (e) => updateBookmarkResults(e.target.value);
    bmInput.addEventListener('compositionend', (e) => updateBookmarkResults(e.target.value));
  }
  document.querySelectorAll('[data-bm-tag]').forEach((el) => {
    el.onclick = () => { state.bookmarkTag = el.dataset.bmTag; render(); };
  });
  bindBookmarkResultEvents(document.getElementById('bm-search-results') || document);
  const bmExport = document.getElementById('btn-bm-export');
  if (bmExport) {
    bmExport.onclick = () => {
      const blob = new Blob([cloud.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bible25-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('북마크 백업 JSON을 다운로드했습니다.');
    };
  }
  const bmImport = document.getElementById('input-bm-import');
  if (bmImport) {
    bmImport.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        const count = await cloud.importJSON(await file.text());
        showToast(`북마크 ${count}건을 복원했습니다.`);
      } catch {
        showToast('올바른 백업 JSON 파일이 아닙니다.');
      }
    };
  }

  // Worship Order events
  const openImporter = document.getElementById('btn-open-importer');
  if (openImporter) {
    openImporter.onclick = () => {
      state.showLiveImporter = !state.showLiveImporter;
      render();
      if (state.showLiveImporter && state.liveSearchResults.length === 0) {
        performLiveWorshipSearch(state.liveSearchQuery);
      }
    };
  }
  const closeImporter = document.getElementById('btn-close-importer');
  if (closeImporter) closeImporter.onclick = () => { state.showLiveImporter = false; render(); };

  document.querySelectorAll('[data-w-cat]').forEach((el) => {
    el.onclick = () => { state.worshipCategory = el.dataset.wCat; render(); };
  });
  document.querySelectorAll('[data-order-id]').forEach((el) => {
    el.onclick = () => { state.activeOrderId = el.dataset.orderId; render(); };
  });
  document.querySelectorAll('.live-kw-chip').forEach((el) => {
    el.onclick = () => performLiveWorshipSearch(el.dataset.kw);
  });
  const liveSearchForm = document.getElementById('live-search-form');
  if (liveSearchForm) {
    liveSearchForm.onsubmit = (e) => {
      e.preventDefault();
      performLiveWorshipSearch(document.getElementById('live-search-input').value);
    };
  }
  document.querySelectorAll('[data-fetch-result]').forEach((el) => {
    el.onclick = () => {
      const item = state.liveSearchResults[parseInt(el.dataset.fetchResult, 10)];
      if (item) fetchWorshipOrderFromUrl(item.link, item.title);
    };
  });
  const liveUrlForm = document.getElementById('live-url-form');
  if (liveUrlForm) {
    liveUrlForm.onsubmit = (e) => {
      e.preventDefault();
      const url = document.getElementById('live-url-input').value.trim();
      if (url) fetchWorshipOrderFromUrl(url);
    };
  }
  const parsePastedBtn = document.getElementById('btn-parse-pasted');
  if (parsePastedBtn) {
    parsePastedBtn.onclick = async () => {
      const raw = document.getElementById('paste-order-text').value.trim();
      if (!raw) return showToast('예배순서지 본문을 붙여넣어 주세요.');
      state.liveVerificationError = '';
      let order;
      try {
        order = parseWorshipOrderText(raw, {
          sourceName: '직접 붙여넣기 자동 파싱',
          requireHapdong: true
        });
      } catch (err) {
        state.liveVerificationError = err.message;
        showToast('⛔ 대한예수교장로회(합동) 소속 교회 확인이 필요합니다.');
        render();
        return;
      }
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        const saved = await cloud.saveWorshipOrder(order);
        state.activeOrderId = saved.id;
        state.worshipCategory = 'ALL';
        state.showLiveImporter = false;
        state.liveVerificationError = '';
        showToast(`✅ 대한예수교장로회(합동) 검증 완료! "${saved.title}" 순서지가 저장되었습니다.`);
        render();
      } catch (err) {
        state.liveVerificationError = err.message || '순서지 저장 중 오류가 발생했습니다.';
        showToast('순서지 저장 중 오류가 발생했습니다.');
        render();
      }
    };
  }
  document.querySelectorAll('[data-meta-field]').forEach((el) => {
    el.oninput = (e) => {
      const allOrders = getAllWorshipOrders();
      const order = allOrders.find((o) => o.id === state.activeOrderId);
      if (!order) return;
      state.draftMetaOverrides[order.id] = {
        ...(state.draftMetaOverrides[order.id] || {}),
        [el.dataset.metaField]: e.target.value
      };
      const meta = getEffectiveMeta(order);
      document.querySelectorAll('.liturgy-step').forEach((stepEl, i) => {
        const s = order.steps[i];
        if (!s) return;
        const titleEl = stepEl.querySelector('strong');
        const contentEl = stepEl.querySelector('.liturgy-content');
        if (titleEl) titleEl.textContent = interpolateMeta(s.title, meta);
        if (contentEl) contentEl.textContent = interpolateMeta(s.content, meta);
      });
    };
  });

  const saveOrderCloudBtn = document.getElementById('btn-save-order-cloud');
  if (saveOrderCloudBtn) {
    saveOrderCloudBtn.onclick = async () => {
      const order = getAllWorshipOrders().find((o) => o.id === state.activeOrderId);
      if (!order) return;
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        const saved = await cloud.saveWorshipOrder({ ...order, meta: getEffectiveMeta(order) });
        delete state.draftMetaOverrides[order.id];
        state.activeOrderId = saved.id;
        showToast('맞춤 예배순서지가 내 계정에 저장되었습니다.');
        render();
      } catch {
        showToast('예배순서지 저장 중 오류가 발생했습니다.');
      }
    };
  }

  const publishSharedBtn = document.getElementById('btn-publish-shared-order');
  if (publishSharedBtn) {
    publishSharedBtn.onclick = async () => {
      if (!cloud.isAdmin()) return;
      const order = getAllWorshipOrders().find((o) => o.id === state.activeOrderId);
      if (!order) return;
      try {
        const published = await cloud.publishSharedWorshipOrder({ ...order, meta: getEffectiveMeta(order) });
        delete state.draftMetaOverrides[order.id];
        state.activeOrderId = published.id;
        showToast('🏛️ 모든 승인된 사용자에게 교회 공용 예배순서지가 배포되었습니다!');
        render();
      } catch {
        showToast('공용 예배순서지 배포 중 오류가 발생했습니다.');
      }
    };
  }

  const orderDeleteBtn = document.getElementById('btn-order-delete');
  if (orderDeleteBtn) {
    orderDeleteBtn.onclick = async () => {
      const user = await ensureApprovedUser();
      if (!user) return;
      await cloud.deleteWorshipOrder(state.activeOrderId);
      state.activeOrderId = INITIAL_WORSHIP_ORDERS[0].id;
      showToast('저장된 예배순서지를 삭제했습니다.');
    };
  }

  const sharedDeleteBtn = document.getElementById('btn-shared-order-delete');
  if (sharedDeleteBtn) {
    sharedDeleteBtn.onclick = async () => {
      if (!cloud.isAdmin()) return;
      await cloud.deleteSharedWorshipOrder(state.activeOrderId);
      state.activeOrderId = INITIAL_WORSHIP_ORDERS[0].id;
      showToast('교회 공용 예배순서지를 삭제했습니다.');
    };
  }

  const orderBm = document.getElementById('btn-order-bm');
  if (orderBm) {
    orderBm.onclick = () => {
      const order = getAllWorshipOrders().find((o) => o.id === state.activeOrderId);
      if (!order) return;
      openBookmarkModal({
        type: 'worship',
        refKey: `worship:${order.id}`,
        title: `[예배순서지] ${order.title}`,
        content: (order.steps || []).map((s) => `${s.order}. ${s.title}`).join(' · '),
        tags: [order.category === '추도예배' ? '추모' : '기도']
      });
    };
  }
  const orderCopy = document.getElementById('btn-order-copy');
  if (orderCopy) {
    orderCopy.onclick = () => {
      const order = getAllWorshipOrders().find((o) => o.id === state.activeOrderId);
      if (!order) return;
      const meta = getEffectiveMeta(order);
      const lines = [
        `[${order.title}]`,
        ...(order.steps || []).map(
          (s) =>
            `${s.order}. ${interpolateMeta(s.title, meta)} (${interpolateMeta(s.leader, meta)})\n${interpolateMeta(s.content, meta)}`
        )
      ];
      navigator.clipboard?.writeText(lines.join('\n\n')).catch(() => {});
      showToast('예배순서지 전체가 클립보드에 복사되었습니다.');
    };
  }
  const orderPrint = document.getElementById('btn-order-print');
  if (orderPrint) orderPrint.onclick = () => window.print();

  // Cross-links & Hymns
  document.querySelectorAll('[data-jump-bible]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: 'bible', chapterKey: el.dataset.jumpBible });
  });
  document.querySelectorAll('[data-jump-hymn]').forEach((el) => {
    el.onclick = () =>
      navigateTo({ tab: 'hymns', hymnNumber: parseInt(el.dataset.jumpHymn, 10) });
  });

  const bindHymnItemEvents = (scope = document) => {
    scope.querySelectorAll('[data-hymn-num]').forEach((el) => {
      el.onclick = () => {
        const num = parseInt(el.dataset.hymnNum, 10);
        if (!Number.isInteger(num)) return;
        audio.stopHymn();
        state.playingHymnNumber = null;
        state.customAbcHymn = null;
        state.activeHymnNumber = num;
        state.hymnRangeIdx = Math.min(HYMN_RANGES.length - 1, Math.floor((num - 1) / 100));
        state.showHymnLinkForm = false;
        render();
      };
    });
  };
  bindHymnItemEvents(document.getElementById('hymn-list-results') || document);

  const hymnSearchInput = document.getElementById('hymn-search-input');
  const clearHymnSearch = document.getElementById('btn-clear-hymn-search');
  const updateHymnSearchResults = (value) => {
    state.hymnSearchQuery = value;
    if (clearHymnSearch) clearHymnSearch.style.display = value ? '' : 'none';
    const resultsEl = document.getElementById('hymn-list-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderHymnCatalogListHtml();
      bindHymnItemEvents(resultsEl);
    }
  };
  if (hymnSearchInput) {
    hymnSearchInput.oninput = (e) => updateHymnSearchResults(e.target.value);
    hymnSearchInput.addEventListener('compositionend', (e) => updateHymnSearchResults(e.target.value));
  }
  if (clearHymnSearch) {
    clearHymnSearch.onclick = () => {
      state.hymnSearchQuery = '';
      render();
      document.getElementById('hymn-search-input')?.focus();
    };
  }
  document.querySelectorAll('[data-hymn-filter]').forEach((el) => {
    el.onclick = () => {
      state.hymnFilterMode = el.dataset.hymnFilter;
      render();
    };
  });
  document.querySelectorAll('[data-hymn-range]').forEach((el) => {
    el.onclick = () => {
      state.hymnRangeIdx = parseInt(el.dataset.hymnRange, 10) || 0;
      render();
    };
  });

  // Admin official YouTube link manager
  const toggleHymnLinkBtn = document.getElementById('btn-toggle-hymn-link-form');
  if (toggleHymnLinkBtn) {
    toggleHymnLinkBtn.onclick = () => {
      state.showHymnLinkForm = !state.showHymnLinkForm;
      render();
    };
  }
  const hymnLinkForm = document.getElementById('hymn-link-form');
  if (hymnLinkForm) {
    hymnLinkForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!cloud.isAdmin()) return;
      const rawUrl = document.getElementById('input-hymn-yt-url')?.value?.trim() || '';
      const channelName = document.getElementById('input-hymn-yt-channel')?.value?.trim() || '';
      const videoTitle = document.getElementById('input-hymn-yt-title')?.value?.trim() || '';
      const licenseNote = document.getElementById('input-hymn-yt-license')?.value?.trim() || '';
      if (!extractYoutubeVideoId(rawUrl)) {
        showToast('올바른 YouTube 영상 URL(youtube.com/watch?v=... 또는 youtu.be/...)을 입력해 주세요.');
        return;
      }
      if (!channelName || !licenseNote) {
        showToast('공식 채널명과 저작권 확인 메모를 모두 입력해 주세요.');
        return;
      }
      try {
        await cloud.saveHymnLink({
          hymnNumber: state.activeHymnNumber,
          youtubeUrlOrId: rawUrl,
          videoTitle,
          channelName,
          licenseNote
        });
        state.showHymnLinkForm = false;
        showToast(`✅ 새찬송가 ${state.activeHymnNumber}장 공식 YouTube 영상이 저장되었습니다.`);
        render();
      } catch (err) {
        showToast(`공식 영상 저장 중 오류: ${err?.message || '권한 또는 입력값을 확인해 주세요.'}`);
      }
    };
  }
  const deleteHymnLinkBtn = document.getElementById('btn-delete-hymn-link');
  if (deleteHymnLinkBtn) {
    deleteHymnLinkBtn.onclick = async () => {
      if (!cloud.isAdmin()) return;
      try {
        await cloud.deleteHymnLink(state.activeHymnNumber);
        state.showHymnLinkForm = false;
        showToast(`새찬송가 ${state.activeHymnNumber}장 공식 영상 연결을 해제했습니다.`);
        render();
      } catch {
        showToast('영상 연결 해제 중 오류가 발생했습니다.');
      }
    };
  }

  // Render Grand Staff Sheet Music via abcjs whenever on Hymns tab & score exists
  if (state.tab === 'hymns') {
    const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
    const scoreData = state.customAbcHymn
      ? { abc: state.customAbcHymn.abc }
      : getHymnScore(entry.number);
    const sheetEl = document.getElementById('hymn-sheet-canvas');

    currentHymnVisualObj = null;
    if (scoreData?.abc) {
      try {
        if (sheetEl) {
          const rendered = abcjs.renderAbc(sheetEl, scoreData.abc, {
            responsive: 'resize',
            visualTranspose: state.hymnTranspose,
            staffwidth: 740,
            paddingtop: 8,
            paddingbottom: 10,
            paddingleft: 6,
            paddingright: 6,
            add_classes: true
          });
          currentHymnVisualObj = rendered?.[0] || null;
        } else {
          const parsed = abcjs.parseOnly(scoreData.abc);
          currentHymnVisualObj = parsed?.[0] || null;
        }
      } catch (err) {
        if (sheetEl) {
          sheetEl.innerHTML = `<div style="padding:12px;font-size:13px;color:#b43c3c;">악보 렌더링 중 오류가 발생했습니다: ${esc(err.message)}</div>`;
        }
      }
    }
  }

  const formatSec = (s) => {
    const total = Math.max(0, Math.floor(s || 0));
    const m = Math.floor(total / 60);
    const r = total % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  const playHymnBtn = document.getElementById('btn-play-hymn');
  if (playHymnBtn) {
    playHymnBtn.onclick = () => {
      const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
      const builtInHymn = entry.builtIn || null;
      const playId = state.customAbcHymn ? 'custom-abc' : entry.number;

      const updateProgress = (elapsed, total) => {
        const fill = document.getElementById('piano-progress-fill');
        const timeEl = document.getElementById('piano-time-text');
        if (fill && total > 0) fill.style.width = `${Math.min(100, (elapsed / total) * 100)}%`;
        if (timeEl) timeEl.textContent = `${formatSec(elapsed)} / ${formatSec(total)}`;
      };

      if (currentHymnVisualObj) {
        audio.playHymnFromAbc(playId, currentHymnVisualObj, {
          tempoScale: state.hymnTempoScale,
          transpose: state.hymnTranspose,
          style: state.hymnPianoStyle,
          baseBpm: state.customAbcHymn ? 86 : builtInHymn?.tempo || 86,
          onStateChange: (playingId) => {
            state.playingHymnNumber = playingId;
            render();
          },
          onProgress: updateProgress
        });
      } else if (builtInHymn) {
        audio.playHymn(builtInHymn, (playingId) => {
          state.playingHymnNumber = playingId;
          render();
        });
      }
    };
  }

  document.querySelectorAll('[data-piano-style]').forEach((el) => {
    el.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.hymnPianoStyle = el.dataset.pianoStyle;
      render();
    };
  });
  document.querySelectorAll('[data-hymn-view]').forEach((el) => {
    el.onclick = () => {
      state.hymnViewMode = el.dataset.hymnView;
      render();
    };
  });
  const transDown = document.getElementById('btn-trans-down');
  if (transDown) {
    transDown.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.hymnTranspose = Math.max(-4, state.hymnTranspose - 1);
      render();
    };
  }
  const transUp = document.getElementById('btn-trans-up');
  if (transUp) {
    transUp.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.hymnTranspose = Math.min(4, state.hymnTranspose + 1);
      render();
    };
  }
  const tempoDown = document.getElementById('btn-tempo-down');
  if (tempoDown) {
    tempoDown.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.hymnTempoScale = Math.max(0.75, Number((state.hymnTempoScale - 0.05).toFixed(2)));
      render();
    };
  }
  const tempoUp = document.getElementById('btn-tempo-up');
  if (tempoUp) {
    tempoUp.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.hymnTempoScale = Math.min(1.25, Number((state.hymnTempoScale + 0.05).toFixed(2)));
      render();
    };
  }
  const printSheetBtn = document.getElementById('btn-print-sheet');
  if (printSheetBtn) printSheetBtn.onclick = () => window.print();

  const toggleAbcBtn = document.getElementById('btn-toggle-abc-importer');
  if (toggleAbcBtn) toggleAbcBtn.onclick = () => { state.showAbcImporter = !state.showAbcImporter; render(); };
  const closeAbcBtn = document.getElementById('btn-close-abc-importer');
  if (closeAbcBtn) closeAbcBtn.onclick = () => { state.showAbcImporter = false; render(); };
  const resetAbcBtn = document.getElementById('btn-reset-abc');
  if (resetAbcBtn) {
    resetAbcBtn.onclick = () => {
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.customAbcHymn = null;
      state.showAbcImporter = false;
      render();
    };
  }
  const abcFileIn = document.getElementById('input-abc-file');
  if (abcFileIn) {
    abcFileIn.onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const txt = await f.text();
      const ta = document.getElementById('textarea-abc-input');
      if (ta) ta.value = txt;
    };
  }
  const applyAbcBtn = document.getElementById('btn-apply-abc');
  if (applyAbcBtn) {
    applyAbcBtn.onclick = () => {
      const raw = document.getElementById('textarea-abc-input')?.value?.trim();
      if (!raw) return showToast('ABC 악보 텍스트를 입력하거나 파일을 선택해 주세요.');
      const titleMatch = raw.match(/^T:\s*(.+)$/m);
      const title = titleMatch ? titleMatch[1].trim() : '불러온 찬송가 악보';
      audio.stopHymn();
      state.playingHymnNumber = null;
      state.customAbcHymn = { title, abc: raw };
      state.showAbcImporter = false;
      state.hymnViewMode = 'both';
      showToast(`🎼 "${title}" 악보를 불러왔습니다. 피아노 반주를 재생해 보세요!`);
      render();
    };
  }
  const hymnBm = document.getElementById('btn-hymn-bm');
  if (hymnBm) {
    hymnBm.onclick = () => {
      const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
      const builtInHymn = entry.builtIn || null;
      const subtitle = `${entry.category}${entry.oldNumber ? ` · 통일 ${entry.oldNumber}장` : ''}`;
      openBookmarkModal({
        type: 'hymn',
        refKey: `hymn:${entry.number}`,
        title: `새찬송가 ${entry.number}장 — ${entry.title}`,
        content: builtInHymn?.lyrics?.[0] || `21세기 새찬송가 ${entry.number}장 "${entry.title}" (${subtitle})`,
        tags: ['감사']
      });
    };
  }
}

function render() {
  renderAuthControls();
  renderNavs();
  const root = document.getElementById('app-root');
  if (state.tab === 'today') root.innerHTML = renderToday();
  else if (state.tab === 'bible') root.innerHTML = renderBible();
  else if (state.tab === 'search') root.innerHTML = renderSearch();
  else if (state.tab === 'bookmarks') root.innerHTML = renderBookmarks();
  else if (state.tab === 'worship') root.innerHTML = renderWorship();
  else if (state.tab === 'admin') root.innerHTML = renderAdmin();
  else root.innerHTML = renderHymns();
  bindEvents();
}

// Header controls
document.getElementById('brand-home').onclick = () => navigateTo({ tab: 'today' });
document.getElementById('btn-theme-toggle').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyThemeAndFont();
};
document.getElementById('btn-font-dec').onclick = () => {
  state.fontSize = Math.max(13, state.fontSize - 1);
  applyThemeAndFont();
};
document.getElementById('btn-font-inc').onclick = () => {
  state.fontSize = Math.min(26, state.fontSize + 1);
  applyThemeAndFont();
};

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

if (!normalizeLocalhostIfNeeded()) {
  applyThemeAndFont();
  cloud.startAuthListener();
  render();
  // Hydrate built-in full 66-book Korean Bible (KRV) + KJV English text + 1~645 Hymn Index in background
  const refreshAfterDataLoad = () => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      if (state.tab === 'search' && state.searchQuery.trim()) {
        const resultsEl = document.getElementById('fuzzy-search-results');
        if (resultsEl) {
          resultsEl.innerHTML = renderSearchResultsHtml();
          resultsEl.querySelectorAll('.search-result-card').forEach((el) => {
            el.onclick = () => {
              const r = lastSearchResults[parseInt(el.dataset.resultIdx, 10)];
              if (r?.item?.action) navigateTo(r.item.action);
            };
          });
        }
      } else if (state.tab === 'hymns') {
        const listEl = document.getElementById('hymn-list-results');
        if (listEl) {
          listEl.innerHTML = renderHymnCatalogListHtml();
          listEl.querySelectorAll('[data-hymn-num]').forEach((el) => {
            el.onclick = () => {
              const num = parseInt(el.dataset.hymnNum, 10);
              if (Number.isInteger(num)) navigateTo({ tab: 'hymns', hymnNumber: num });
            };
          });
        }
      }
      return;
    }
    render();
  };
  ensureHymnIndexLoaded(() => refreshAfterDataLoad()).catch(() => {});
  ensureKrvLoaded(() => {
    refreshAfterDataLoad();
    setTimeout(() => {
      try {
        warmBibleSearchIndex();
      } catch {
        // ignore idle warmup error
      }
    }, 150);
    if (state.showEnglish) {
      ensureKjvLoaded(() => refreshAfterDataLoad()).catch(() => {});
    }
  }).catch(() => {});
}
