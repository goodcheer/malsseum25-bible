/**
 * Hierarchical Back-Gesture & History API Router
 *
 * Prevents accidental service exit on mobile back swipes/buttons by keeping a
 * synchronized History stack + root sentinel guard:
 *   1. Close active overlay (modal -> quick companion drawer -> book picker)
 *   2. Close active sub-view (worship session mode -> external split viewer)
 *   3. Pop previous navigation entry (tab, chapterKey, scrollY)
 *   4. At root ('today'), absorb 1st back press with 2s exit-confirmation toast
 */

const EXIT_GUARD_WINDOW_MS = 2000;
const MAX_STACK_DEPTH = 40;

export function createRouter({
  state,
  render,
  hasOpenModal = () => false,
  closeActiveModal = () => {},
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

  function pushBrowserGuard(tag = 'malsseum25') {
    if (!hist || typeof hist.pushState !== 'function') return;
    try {
      hist.pushState({ __m25: tag, ts: now() }, '', win?.location?.hash || '#app');
    } catch {
      // ignore restricted history environments
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    if (hist && typeof hist.replaceState === 'function') {
      try {
        hist.replaceState({ __m25: 'sentinel', ts: now() }, '', win?.location?.pathname || '/');
        hist.pushState({ __m25: 'active', ts: now() }, '', '#today');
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
    return stack.length > 0 || state.tab !== 'today';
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
      render();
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
      state.tab = prev.tab || 'today';
      if (prev.chapterKey) state.activeChapterKey = prev.chapterKey;
      state.selectedVerse = null;
      state.showBookPicker = false;
      render();
      if (win && typeof win.scrollTo === 'function') {
        win.scrollTo({ top: prev.scrollY || 0, behavior: 'auto' });
      }
      return true;
    }

    // 4. Non-home tab returns to home ('today') first
    if (state.tab !== 'today' && state.tab !== 'approval') {
      state.tab = 'today';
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
