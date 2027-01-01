/**
 * 말씀25 — Minimal Application Controller
 * Coordinates shell navigation, route persistence, back-gesture router, auth/RBAC, overlays, and views.
 */

import { ensureKjvLoaded, ensureKrvLoaded, warmBibleSearchIndex } from './bibleLoader.js';
import { auth, getStandaloneUrl, initNativeAuthCallbackListener, normalizeLocalhostIfNeeded, signInWithGoogle, signOutUser } from './firebase.js';
import { ensureHymnIndexLoaded } from './hymnCatalog.js';
import { createRouter } from './router.js';
import { closeNativeSplitWebView, isNativeCapacitor, registerNativeBackHandler } from './runtime.js';
import {
  applyRouteToState, applyThemeAndFont, clearPersistedRoute, createCloudStore, createNavigator,
  getActiveTabs, hydrateRouteFromLocation, parseRouteFromHash, resolveAllowedTab, state, syncTabWithAuth
} from './state.js';
import { mountApkPromo } from './ui/apkPromo.js';
import {
  mountCompanionDrawer, openBibleCompanion, openExternalViewer, openHymnCompanion,
  renderCompanionDrawer, renderCompanionOnly, syncExternalViewerRoot, syncNativeSplitBounds
} from './ui/companionDrawer.js';
import { esc, icon, showToast } from './ui/dom.js';
import { closeModal, openBookmarkModal as openBmModal } from './ui/modals.js';
import {
  createOnboardingStore, maybeAutoOpenOnboarding, mountContextualTip,
  openOnboardingModal, renderContextualTipHtml, resetOnboardingSessionFlag
} from './ui/onboarding.js';
import { openWorshipSessionDraft, openWorshipSessionView } from './ui/worshipSession.js';
import { mountAdmin, renderAdmin } from './views/admin.js';
import { mountApproval, renderApproval } from './views/approval.js';
import { mountBible, renderBible } from './views/bible.js';
import { mountBookmarks, renderBookmarks } from './views/bookmarks.js';
import { mountHymns, refreshHymnList, renderHymns } from './views/hymns.js';
import { mountSearch, refreshSearchResults, renderSearch } from './views/search.js';
import { mountWorship, renderWorship } from './views/worship.js';

const VIEWS = {
  approval: { render: renderApproval, mount: mountApproval },
  bible: { render: renderBible, mount: mountBible },
  search: { render: renderSearch, mount: mountSearch },
  bookmarks: { render: renderBookmarks, mount: mountBookmarks },
  worship: { render: renderWorship, mount: mountWorship },
  hymns: { render: renderHymns, mount: mountHymns },
  admin: { render: renderAdmin, mount: mountAdmin }
};

const ROLE_META = {
  admin: { label: '관리자', color: 'var(--accent)' },
  approved: { label: '승인', color: 'var(--success)' },
  rejected: { label: '거절', color: 'var(--danger)' },
  pending: { label: '대기', color: 'var(--ink-soft)' }
};

const cloud = createCloudStore(() => render());
const onboarding = createOnboardingStore();

const router = createRouter({
  state,
  render,
  hasOpenModal: () => Boolean(document.getElementById('modal-container')?.innerHTML?.trim()),
  closeActiveModal: () => {
    const modal = document.getElementById('modal-container');
    if (modal?.querySelector('#onb-modal-bg')) onboarding.markCompleted();
    closeModal();
  },
  onCloseCompanion: () => {
    state.companion.autoSyncAllowed = false;
    syncNativeSplitBounds(state);
    renderCompanionOnly(ctx);
  },
  onCloseExternalViewer: () => {
    if (state.externalViewer.nativeActive) {
      state.externalViewer.nativeActive = false;
      closeNativeSplitWebView();
    }
    syncExternalViewerRoot(ctx);
  },
  showToast
});

const navigateTo = createNavigator({ render, cloud, getRouter: () => router, openExternal: (item) => openExternalViewer(ctx, item) });

async function ensureSignedIn() {
  if (auth.currentUser) return auth.currentUser;
  const res = await signInWithGoogle();
  if (res.user) { state.authBanner = null; showToast(`${res.user.displayName || '성도'}님 로그인됨`); render(); return res.user; }
  if (res.needsExternalBrowser) { state.authBanner = '팝업이 차단되었습니다. 새 창에서 열어 Google 로그인을 진행해 주세요.'; render(); }
  else if (res.errorMessage) showToast(res.errorMessage);
  return null;
}

async function ensureApprovedUser() {
  const user = await ensureSignedIn();
  if (!user) return null;
  if (cloud.isApprovedOrAdmin()) return user;
  state.tab = 'approval';
  render();
  showToast('관리자 승인 후 이용 가능합니다.');
  return null;
}

const ctx = {
  state, cloud, router, onboarding, applyThemeAndFont, navigateTo, render, ensureSignedIn, ensureApprovedUser,
  openBookmarkModal: (entry) => { router.pushOverlay('modal'); openBmModal(ctx, entry); },
  openOnboardingModal: (opts) => { router.pushOverlay('modal'); openOnboardingModal(ctx, opts); },
  openBibleCompanion: (opts) => openBibleCompanion(ctx, opts),
  openHymnCompanion: (num) => openHymnCompanion(ctx, num),
  openExternalViewer: (item) => openExternalViewer(ctx, item),
  openWorshipSessionDraft: (seed) => openWorshipSessionDraft(ctx, seed),
  openWorshipSessionView: (session) => openWorshipSessionView(ctx, session)
};

function renderAuthControls() {
  const host = document.getElementById('auth-controls');
  const banner = document.getElementById('auth-banner-slot');
  const approved = cloud.isApprovedOrAdmin();
  const quickSearchBtn = document.getElementById('btn-quick-search');
  if (quickSearchBtn) quickSearchBtn.style.display = approved ? '' : 'none';
  const guideBtn = document.getElementById('btn-open-guide');
  if (guideBtn) guideBtn.style.display = approved ? '' : 'none';

  if (host) {
    if (cloud.user) {
      const rm = ROLE_META[cloud.getRole()] || ROLE_META.pending;
      const label = esc(cloud.user.displayName || cloud.user.email || '계정');
      host.innerHTML = `
        <span class="role-pill"><span class="dot" style="background:${rm.color};"></span>${rm.label}</span>
        <button class="btn btn-sm btn-ghost" id="btn-sign-out" type="button" title="${label}">로그아웃</button>
      `;
      document.getElementById('btn-sign-out').onclick = async () => {
        resetOnboardingSessionFlag();
        await signOutUser();
        clearPersistedRoute(state);
        showToast('로그아웃되었습니다.');
      };
    } else {
      host.innerHTML = `<button class="btn btn-sm btn-primary" id="btn-sign-in" type="button">로그인</button>`;
      document.getElementById('btn-sign-in').onclick = () => ensureSignedIn();
    }
  }

  if (!banner) return;
  const parts = [];
  if (state.authBanner) {
    const standalone = esc(getStandaloneUrl().toString());
    parts.push(`
      <div role="alert" class="banner">
        <span>${esc(state.authBanner)}</span>
        <div class="inline-row">
          <a class="btn btn-sm btn-primary" href="${standalone}" target="_blank" rel="noopener noreferrer">새 창 열기</a>
          <button class="btn btn-sm btn-ghost" id="btn-dismiss-auth-banner" type="button">닫기</button>
        </div>
      </div>
    `);
  }
  if (cloud.lastError) parts.push(`<div role="alert" class="banner banner-danger">${esc(cloud.lastError)}</div>`);
  banner.innerHTML = parts.join('');

  const dismissBtn = document.getElementById('btn-dismiss-auth-banner');
  if (dismissBtn) dismissBtn.onclick = () => { state.authBanner = null; renderAuthControls(); };
}

function renderNavs() {
  const desktopNav = document.getElementById('desktop-nav');
  const bottomNav = document.getElementById('bottom-nav');
  const tabs = getActiveTabs(cloud);
  const bmCount = cloud.listBookmarks().length;
  const pendingCount = cloud.allUsers.filter((u) => u.role === 'pending').length;

  if (bottomNav) bottomNav.style.setProperty('--nav-cols', String(tabs.length));
  if (desktopNav) {
    desktopNav.innerHTML = tabs
      .map((t) => {
        const count = t.id === 'bookmarks' && bmCount ? bmCount : t.id === 'admin' && pendingCount ? pendingCount : 0;
        return `<button type="button" class="nav-pill ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}${count ? `<span class="nav-count">${count}</span>` : ''}</button>`;
      })
      .join('');
  }
  if (bottomNav) {
    bottomNav.innerHTML = tabs
      .map((t) => `<button type="button" class="bnav-btn ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}">${icon(t.icon, 18)}<span>${t.label}</span></button>`)
      .join('');
  }

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.onclick = () => {
      const next = resolveAllowedTab(cloud, btn.dataset.tab);
      if (state.worshipSession?.open && next !== 'worship') state.worshipSession.open = false;
      navigateTo({ tab: next });
    };
  });
}

function render() {
  syncTabWithAuth(cloud, state, resolveAllowedTab);
  renderAuthControls();
  renderNavs();
  const root = document.getElementById('app-root');
  const view = VIEWS[state.tab] || VIEWS.approval;
  if (root) root.innerHTML = `${renderContextualTipHtml(ctx)}${view.render(ctx)}`;
  mountContextualTip(ctx);
  view.mount(ctx);

  syncExternalViewerRoot(ctx);
  const compRoot = document.getElementById('companion-drawer-root');
  if (compRoot) { compRoot.innerHTML = renderCompanionDrawer(ctx); mountCompanionDrawer(ctx); }

  maybeAutoOpenOnboarding(ctx);
}

function openQuickSearch() {
  if (!cloud.isApprovedOrAdmin()) return;
  navigateTo({ tab: 'search' });
  requestAnimationFrame(() => document.getElementById('fuzzy-search-input')?.focus());
}

document.getElementById('brand-home').onclick = () => navigateTo({ tab: 'bible' });
document.getElementById('btn-quick-search').onclick = openQuickSearch;
document.getElementById('btn-open-guide').onclick = () => { if (cloud.isApprovedOrAdmin()) ctx.openOnboardingModal(); };
document.getElementById('btn-theme-toggle').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyThemeAndFont(); };
document.getElementById('btn-font-dec').onclick = () => { state.fontSize = Math.max(13, state.fontSize - 1); applyThemeAndFont(); };
document.getElementById('btn-font-inc').onclick = () => { state.fontSize = Math.min(26, state.fontSize + 1); applyThemeAndFont(); };

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openQuickSearch(); return; }
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
  if (e.key === '/' && !typing) { e.preventDefault(); openQuickSearch(); return; }
  if (e.key === 'Escape') router.handleBack();
});

if ('serviceWorker' in navigator && !isNativeCapacitor() && window.location.protocol !== 'capacitor:') {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let swReloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || swReloaded) return;
    swReloaded = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
}

if (!normalizeLocalhostIfNeeded()) {
  hydrateRouteFromLocation(state);
  router.init();
  window.addEventListener('hashchange', () => {
    if (applyRouteToState(parseRouteFromHash(window.location.hash), state)) render();
  });
  registerNativeBackHandler(() => router.handleBack());
  initNativeAuthCallbackListener((res) => {
    if (res.user) { state.authBanner = null; showToast(`${res.user.displayName || '성도'}님 로그인됨`); render(); }
    else if (res.errorMessage) showToast(res.errorMessage);
  });
  applyThemeAndFont();
  cloud.startAuthListener();
  render();
  mountApkPromo();

  const refreshAfterDataLoad = () => {
    if (!cloud.isApprovedOrAdmin()) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      if (state.tab === 'search' && state.searchQuery.trim()) refreshSearchResults(ctx);
      else if (state.tab === 'hymns') refreshHymnList(ctx);
      return;
    }
    render();
  };

  ensureHymnIndexLoaded(() => refreshAfterDataLoad()).catch(() => {});
  ensureKrvLoaded(() => {
    refreshAfterDataLoad();
    setTimeout(() => { try { warmBibleSearchIndex(); } catch { /* ignore */ } }, 150);
    if (state.showEnglish) ensureKjvLoaded(() => refreshAfterDataLoad()).catch(() => {});
  }).catch(() => {});
}
