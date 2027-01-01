/**
 * Today View — Live Daily QT & Family Devotional Link Directory
 * Clicking a row opens the in-app split external viewer (with quick Bible/Hymn dock);
 * scripture/hymn pills open the Quick Companion Drawer without leaving the screen.
 */

import { getApiUrl } from '../runtime.js';
import { parseScriptureRefRange } from '../worshipLocalParser.js';
import { esc, icon, showToast } from '../ui/dom.js';

const CATEGORIES = [
  ['all', '전체'],
  ['qt', '매일 QT'],
  ['family', '가정예배']
];

let fetchSeq = 0;

function formatTodayKorean() {
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
      timeZone: 'Asia/Seoul'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function getFilteredDevotionals(state) {
  const items = Array.isArray(state.devotionalItems) ? state.devotionalItems : [];
  if (state.devotionalCategory && state.devotionalCategory !== 'all') {
    return items.filter((item) => item.category === state.devotionalCategory);
  }
  return items;
}

function renderListHtml(ctx) {
  const { state, cloud } = ctx;
  const items = getFilteredDevotionals(state);

  if (state.devotionalLoading && items.length === 0) {
    return `<div class="empty-state"><span>오늘의 묵상을 불러오는 중...</span></div>`;
  }
  if (state.devotionalError && items.length === 0) {
    return `
      <div class="empty-state">
        <span>${esc(state.devotionalError)}</span>
        <button type="button" class="btn btn-sm" id="btn-today-retry">다시 시도</button>
      </div>`;
  }
  if (items.length === 0) {
    return `<div class="empty-state"><span>표시할 묵상이 없습니다</span></div>`;
  }

  return `
    <div class="list-stack">
      ${items
        .map((item) => {
          const isBm = cloud.isBookmarked(`dev:${item.id}`);
          const parsedRef = item.scriptureRef ? parseScriptureRefRange(item.scriptureRef) : null;
          const metaPrefix = [item.sourceName, item.domain].filter(Boolean).join(' · ');
          const metaHtml = item.publishedAt
            ? `${esc(metaPrefix)} · <span class="nowrap">${esc(item.publishedAt)}</span>`
            : esc(metaPrefix);

          return `
            <div class="list-row worship-row">
              <a
                class="worship-row-link"
                href="${esc(item.url)}"
                data-dev-open="${esc(item.id)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                <div class="inline-row" style="gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                  <span class="badge-subtle">${esc(item.categoryLabel || '묵상')}</span>
                  ${item.scriptureRef ? `<span class="soft" style="font-size:12.5px;font-weight:500;">${esc(item.scriptureRef)}</span>` : ''}
                </div>
                <div class="list-row-title worship-title">${esc(item.title)}</div>
                <div class="list-row-meta">${metaHtml}</div>
              </a>
              <div class="list-row-actions worship-row-actions">
                ${
                  parsedRef
                    ? `<button type="button" class="btn btn-sm btn-ghost" data-dev-bible="${esc(item.scriptureRef)}" title="빠른 성경 본문">본문</button>`
                    : ''
                }
                ${
                  item.hymnNumber
                    ? `<button type="button" class="btn btn-sm btn-ghost" data-dev-hymn="${item.hymnNumber}" title="빠른 찬송가">찬송 ${item.hymnNumber}</button>`
                    : ''
                }
                <button
                  type="button"
                  class="icon-btn"
                  data-dev-bm="${esc(item.id)}"
                  aria-label="${isBm ? '북마크 편집' : '북마크'}"
                  title="${isBm ? '북마크 편집' : '북마크'}"
                >
                  ${icon(isBm ? 'bookmarkFilled' : 'bookmark', 14)}
                </button>
              </div>
            </div>`;
        })
        .join('')}
    </div>
  `;
}

function bindListEvents(ctx, scope) {
  if (!scope) return;
  const { state, openBookmarkModal } = ctx;

  const retryBtn = scope.querySelector('#btn-today-retry');
  if (retryBtn) {
    retryBtn.onclick = () => ensureDevotionalsLoaded(ctx, { forceRefresh: true });
  }

  scope.querySelectorAll('[data-dev-open]').forEach((el) => {
    el.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const item = (state.devotionalItems || []).find((x) => x.id === el.dataset.devOpen);
      if (item) ctx.openExternalViewer?.(item);
    };
  });

  scope.querySelectorAll('[data-dev-bible]').forEach((el) => {
    el.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.openBibleCompanion?.({ ref: el.dataset.devBible });
    };
  });

  scope.querySelectorAll('[data-dev-hymn]').forEach((el) => {
    el.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const num = parseInt(el.dataset.devHymn, 10);
      if (Number.isInteger(num)) ctx.openHymnCompanion?.(num);
    };
  });

  scope.querySelectorAll('[data-dev-bm]').forEach((el) => {
    el.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const item = (state.devotionalItems || []).find((x) => x.id === el.dataset.devBm);
      if (!item) return;
      openBookmarkModal({
        type: 'devotional',
        refKey: `dev:${item.id}`,
        title: item.title,
        content: item.url,
        tags: [item.category === 'family' ? '가정' : '묵상'],
        note: [item.sourceName, item.scriptureRef, item.publishedAt].filter(Boolean).join(' · ')
      });
    };
  });
}

function refreshTodayDom(ctx) {
  const { state } = ctx;
  const listEl = document.getElementById('today-devotional-list');
  const countEl = document.getElementById('today-count');
  const refreshBtn = document.getElementById('btn-today-refresh');

  if (countEl) {
    const count = getFilteredDevotionals(state).length;
    countEl.textContent = state.devotionalLoaded ? `${count}` : '';
  }
  if (refreshBtn) {
    refreshBtn.disabled = Boolean(state.devotionalLoading);
    const svg = refreshBtn.querySelector('svg');
    if (svg) svg.classList.toggle('icon-spin', Boolean(state.devotionalLoading));
  }
  if (listEl) {
    listEl.innerHTML = renderListHtml(ctx);
    bindListEvents(ctx, listEl);
  }
}

export async function ensureDevotionalsLoaded(ctx, { forceRefresh = false } = {}) {
  const { state } = ctx;
  if (!forceRefresh && (state.devotionalLoaded || state.devotionalLoading)) return;

  const seq = ++fetchSeq;
  state.devotionalLoading = true;
  state.devotionalError = '';
  refreshTodayDom(ctx);

  try {
    const qs = forceRefresh ? '?refresh=1' : '';
    const res = await fetch(getApiUrl(`/api/devotionals/live${qs}`), { cache: 'no-store' });
    const data = await res.json();
    if (seq !== fetchSeq) return;
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    state.devotionalItems = Array.isArray(data.items) ? data.items : [];
    state.devotionalLoaded = true;
    state.devotionalLoading = false;
    state.devotionalError = '';
    if (forceRefresh) showToast('최신 묵상 목록을 불러왔습니다.');
  } catch (err) {
    if (seq !== fetchSeq) return;
    state.devotionalLoading = false;
    state.devotionalError = err?.message || '오늘의 묵상을 불러오지 못했습니다.';
    if (forceRefresh) showToast(state.devotionalError);
  }

  refreshTodayDom(ctx);
}

export function renderToday(ctx) {
  const { state } = ctx;
  const count = getFilteredDevotionals(state).length;

  return `
    <div class="reading-col stack-md">
      <form id="today-search-form" class="search-field" role="search">
        <span class="search-icon">${icon('search', 15)}</span>
        <input
          class="input"
          id="today-search-input"
          placeholder="성경, 찬송가, 가정예배지 검색"
          autocomplete="off"
        />
        <span class="search-trailing"><kbd class="kbd">⌘K</kbd></span>
      </form>

      <div class="toolbar">
        <div class="inline-row">
          <h1 style="font-size:18px;font-weight:600;letter-spacing:-0.02em;">오늘의 묵상</h1>
          <span class="soft" id="today-count" style="font-size:12.5px;">${state.devotionalLoaded ? count : ''}</span>
        </div>
        <div class="inline-row" style="gap:6px;">
          <span class="soft nowrap" style="font-size:12.5px;">${esc(formatTodayKorean())}</span>
          <button
            type="button"
            class="icon-btn"
            id="btn-today-refresh"
            title="최신 목록 갱신"
            aria-label="최신 목록 갱신"
            ${state.devotionalLoading ? 'disabled' : ''}
          >
            ${icon('refresh', 15)}
          </button>
        </div>
      </div>

      <div class="pill-row">
        ${CATEGORIES.map(
          ([id, label]) =>
            `<button type="button" class="chip ${state.devotionalCategory === id ? 'active' : ''}" data-dev-cat="${id}">${label}</button>`
        ).join('')}
      </div>

      <div id="today-devotional-list">${renderListHtml(ctx)}</div>
    </div>
  `;
}

export function mountToday(ctx) {
  const { state, render, navigateTo } = ctx;

  const form = document.getElementById('today-search-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      state.searchQuery = document.getElementById('today-search-input')?.value || '';
      navigateTo({ tab: 'search' });
      requestAnimationFrame(() => document.getElementById('fuzzy-search-input')?.focus());
    };
  }

  const refreshBtn = document.getElementById('btn-today-refresh');
  if (refreshBtn) {
    if (state.devotionalLoading) refreshBtn.querySelector('svg')?.classList.add('icon-spin');
    refreshBtn.onclick = () => ensureDevotionalsLoaded(ctx, { forceRefresh: true });
  }

  document.querySelectorAll('[data-dev-cat]').forEach((el) => {
    el.onclick = () => {
      state.devotionalCategory = el.dataset.devCat;
      render();
    };
  });

  bindListEvents(ctx, document.getElementById('today-devotional-list'));

  if (!state.devotionalLoaded && !state.devotionalLoading) {
    ensureDevotionalsLoaded(ctx);
  }
}
