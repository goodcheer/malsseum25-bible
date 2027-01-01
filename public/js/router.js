/**
 * Hash-Based Route Persistence & Hierarchical Back-Gesture Router
 *
 * 1. Route Persistence (from rev29): keeps active tab, hymn number, and Bible
 *    chapter/verse in the URL hash + sessionStorage fallback so page reloads
 *    never reset to the landing tab while respecting RBAC approval gating.
 * 2. Back-Gesture Exit Guard: prevents accidental service exit on mobile back
 *    swipes/buttons via a synchronized History stack + root sentinel:
 *      - Overlays (modal -> quick companion drawer -> book picker)
 *      - Sub-views (worship session mode -> external split viewer)
 *      - Navigation history stack (previous tab, chapterKey, scrollY)
 *      - Non-root tab -> returns to root ('bible') first
 *      - At root ('bible'), absorbs 1st back press with 2s exit-confirmation toast
 */

import { hasChapterKey, parseChapterKey } from './bibleLoader.js';

export const LAST_ROUTE_KEY = 'bible25_last_route_v1';
export const VALID_ROUTE_TABS = new Set(['bible', 'search', 'bookmarks', 'worship', 'hymns', 'admin']);
const HYMN_RANGE_COUNT = 7;
const EXIT_GUARD_WINDOW_MS = 2000;
const MAX_STACK_DEPTH = 40;

export function resolveTabAccess(cloud, requestedTab) {
  if (!cloud?.isApprovedOrAdmin?.()) return 'approval';
  if (!requestedTab || requestedTab === 'approval' || requestedTab === 'today') return 'bible';
  if (requestedTab === 'admin' && !cloud.isAdmin()) return 'bible';
  return requestedTab;
}

export function parseRouteFromHash(rawHash) {
  const cleaned = String(rawHash || '').replace(/^#\/?/, '').trim();
  if (!cleaned) return null;
  const [rawTab, ...rest] = cleaned.split('/');
  const tab = rawTab.toLowerCase();
  if (!VALID_ROUTE_TABS.has(tab)) return null;

  const route = { tab };
  const param = rest.join('/').trim();
  if (tab === 'hymns' && param) {
    const num = parseInt(param, 10);
    if (Number.isInteger(num) && num >= 1 && num <= 645) route.hymnNumber = num;
  } else if (tab === 'bible' && param) {
    const m = param.match(/^([a-z0-9]+):(\d+)(?::(\d+))?$/i);
    if (m) {
      const chKey = `${m[1].toLowerCase()}:${parseInt(m[2], 10)}`;
      if (hasChapterKey(chKey)) {
        route.chapterKey = chKey;
        const v = m[3] ? parseInt(m[3], 10) : null;
        if (Number.isInteger(v) && v >= 1) route.verse = v;
      }
    }
  }
  return route;
}

export function serializeRouteToHash(st) {
  const tab = String(st?.tab || '').toLowerCase();
  if (!VALID_ROUTE_TABS.has(tab)) return '';
  if (tab === 'hymns') {
    const num = Math.max(1, Math.min(645, parseInt(st.activeHymnNumber, 10) || 1));
    return `#hymns/${num}`;
  }
  if (tab === 'bible') {
    const chKey = hasChapterKey(st.activeChapterKey, st.customChapters) ? st.activeChapterKey : 'psa:23';
    const v = Number.isInteger(st.selectedVerse) && st.selectedVerse >= 1 ? `:${st.selectedVerse}` : '';
    return `#bible/${chKey}${v}`;
  }
  return `#${tab}`;
}

export function applyRouteToState(route, st) {
  if (!route || !VALID_ROUTE_TABS.has(route.tab)) return false;
  st.requestedTab = route.tab;
  st.tab = route.tab;
  if (route.chapterKey && hasChapterKey(route.chapterKey, st.customChapters)) {
    st.activeChapterKey = route.chapterKey;
    st.pickerBookId = parseChapterKey(route.chapterKey).bookId;
    st.selectedVerse = route.verse || null;
    st.showBookPicker = false;
  }
  if (route.hymnNumber) {
    const num = Math.max(1, Math.min(645, Number(route.hymnNumber) || 1));
    st.activeHymnNumber = num;
    st.hymnRangeIdx = Math.min(HYMN_RANGE_COUNT - 1, Math.floor((num - 1) / 100));
    st.showHymnLinkForm = false;
  }
  return true;
}

export function hydrateRouteFromLocation(st) {
  if (typeof window === 'undefined') return false;
  const fromHash = parseRouteFromHash(window.location.hash);
  if (fromHash) return applyRouteToState(fromHash, st);
  try {
    const saved = window.sessionStorage?.getItem(LAST_ROUTE_KEY);
    const fromStorage = parseRouteFromHash(saved);
    if (fromStorage) return applyRouteToState(fromStorage, st);
  } catch {
    // ignore storage access errors
  }
  return false;
}

export function syncRouteToUrl(st) {
  const hash = serializeRouteToHash(st);
  if (!hash || typeof window === 'undefined') return hash;
  try {
    window.sessionStorage?.setItem(LAST_ROUTE_KEY, hash);
  } catch {
    // ignore storage access errors
  }
  try {
    if (window.location.hash !== hash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
    }
  } catch {
    // ignore history errors
  }
  return hash;
}

export function clearPersistedRoute(st) {
  st.requestedTab = 'bible';
  st.tab = 'approval';
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(LAST_ROUTE_KEY);
  } catch {
    // ignore storage access errors
  }
  try {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    }
  } catch {
    // ignore history errors
  }
}

export function syncTabWithAuth(cloud, st, resolveFn = resolveTabAccess) {
  if (!cloud?.isApprovedOrAdmin?.()) {
    st.tab = 'approval';
    return st.tab;
  }
  const desired = st.tab === 'approval' ? st.requestedTab : st.tab;
  st.tab = resolveFn(cloud, desired);
  st.requestedTab = st.tab;
  syncRouteToUrl(st);
  return st.tab;
}

export function createRouter({
  state,
  render,
  hasOpenModal = () => false,
  closeActiveModal = () => {},
  onCloseCompanion = null,
  onCloseExternalViewer = () => {},
  showToast = () => {},
  win = typeof window !== 'undefined' ? window : null,
  hist = typeof history !== 'undefined' ? history : null,
  now = () => Date.now()
} = {}) {
  const stack = [];
  let lastRootBackAt = -Infinity;
  let initialized = false;
  let suppressNextPop = false;

  function currentSnapshot() {
    return {
      tab: state.tab,
      chapterKey: state.activeChapterKey,
      scrollY: typeof win?.scrollY === 'number' ? win.scrollY : 0
    };
  }

  function currentHash() {
    return serializeRouteToHash(state) || win?.location?.hash || '#bible';
  }

  function pushBrowserGuard(tag = 'malsseum25') {
    if (!hist || typeof hist.pushState !== 'function') return;
    try {
      hist.pushState({ __m25: tag, ts: now() }, '', currentHash());
    } catch {
      // ignore restricted history environments
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    const initialHash = currentHash();
    if (hist && typeof hist.replaceState === 'function') {
      try {
        hist.replaceState({ __m25: 'sentinel', ts: now() }, '', win?.location?.pathname || '/');
        hist.pushState({ __m25: 'active', ts: now() }, '', initialHash);
      } catch {
        // ignore
      }
    }
    if (win && typeof win.addEventListener === 'function') {
      win.addEventListener('popstate', () => {
        if (suppressNextPop) {
          suppressNextPop = false;
          return;
        }
        const handled = handleBack({ fromPopState: true });
        if (handled) {
          pushBrowserGuard('active');
        }
      });
    }
  }

  function pushRoute(nextTab, nextChapterKey = state.activeChapterKey) {
    const prev = currentSnapshot();
    const sameTab = prev.tab === nextTab;
    const sameChapter = nextTab !== 'bible' || prev.chapterKey === nextChapterKey;
    if (sameTab && sameChapter) return;

    stack.push(prev);
    if (stack.length > MAX_STACK_DEPTH) stack.shift();
    lastRootBackAt = -Infinity;
    if (hist && typeof hist.pushState === 'function') {
      try {
        const hash = nextTab === 'bible' ? `#bible/${nextChapterKey}` : `#${nextTab}`;
        hist.pushState({ __m25: 'route', tab: nextTab, chapterKey: nextChapterKey }, '', hash);
      } catch {
        // ignore
      }
    }
  }

  function pushOverlay(name) {
    if (!name) return;
    lastRootBackAt = -Infinity;
    pushBrowserGuard(`overlay:${name}`);
  }

  function pushSubView(name) {
    if (!name) return;
    lastRootBackAt = -Infinity;
    pushBrowserGuard(`subview:${name}`);
  }

  function canGoBack() {
    if (hasOpenModal()) return true;
    if (state.companion?.open) return true;
    if (state.tab === 'bible' && state.showBookPicker) return true;
    if (state.worshipSession?.open) return true;
    if (state.externalViewer?.open) return true;
    return stack.length > 0 || (state.tab !== 'bible' && state.tab !== 'approval');
  }

  /**
   * Executes one step of hierarchical back navigation.
   * Returns true if handled inside the app, false if the app should exit.
   */
  function handleBack({ fromPopState = false } = {}) {
    // 1. Overlays
    if (hasOpenModal()) {
      closeActiveModal();
      return true;
    }
    if (state.companion?.open) {
      state.companion.open = false;
      if (typeof onCloseCompanion === 'function') onCloseCompanion();
      else render();
      return true;
    }
    if (state.tab === 'bible' && state.showBookPicker) {
      state.showBookPicker = false;
      render();
      return true;
    }

    // 2. Sub-views
    if (state.worshipSession?.open) {
      state.worshipSession.open = false;
      render();
      return true;
    }
    if (state.externalViewer?.open) {
      state.externalViewer.open = false;
      onCloseExternalViewer();
      render();
      return true;
    }

    // 3. Navigation history stack (previous tab / Bible chapter)
    if (stack.length > 0) {
      const prev = stack.pop();
      state.tab = prev.tab || 'bible';
      state.requestedTab = state.tab;
      if (prev.chapterKey) state.activeChapterKey = prev.chapterKey;
      state.selectedVerse = null;
      state.showBookPicker = false;
      render();
      if (win && typeof win.scrollTo === 'function') {
        win.scrollTo({ top: prev.scrollY || 0, behavior: 'auto' });
      }
      return true;
    }

    // 4. Non-root tab returns to root ('bible') first
    if (state.tab !== 'bible' && state.tab !== 'approval') {
      state.tab = 'bible';
      state.requestedTab = 'bible';
      render();
      if (win && typeof win.scrollTo === 'function') {
        win.scrollTo({ top: 0, behavior: 'auto' });
      }
      return true;
    }

    // 5. Root double-back exit guard
    const t = now();
    if (t - lastRootBackAt < EXIT_GUARD_WINDOW_MS) {
      lastRootBackAt = -Infinity;
      if (!fromPopState && hist && typeof hist.back === 'function') {
        suppressNextPop = true;
        hist.back();
      }
      return false;
    }

    lastRootBackAt = t;
    showToast('한 번 더 뒤로가기하면 종료됩니다.');
    return true;
  }

  return {
    init,
    pushRoute,
    pushOverlay,
    pushSubView,
    handleBack,
    canGoBack,
    getStackDepth: () => stack.length
  };
}
