/**
 * Worship Order View — Minimal Live Link Directory
 * Fetches ONLY index-page / RSS metadata via /api/worship-orders/live.
 * Clicking a row opens the original page in a new tab; bookmark button saves the link.
 */

import { fuzzySearchItems } from '../fuzzySearch.js';
import { bindImeInput, esc, icon, showToast } from '../ui/dom.js';

const DENOMINATIONS = [
  ['all', '전체'],
  ['hapdong', '예장합동'],
  ['tonghap', '예장통합'],
  ['baptist', '기침'],
  ['holiness', '기성'],
  ['other', '기타']
];

const TOPICS = [
  ['all', '전체'],
  ['family', '가정'],
  ['holiday', '명절'],
  ['memorial', '추모'],
  ['newyear', '신년·송구영신'],
  ['season', '절기']
];

const TOPIC_LABEL = Object.fromEntries(TOPICS);

let fetchSeq = 0;

function getFilteredItems(state) {
  let items = Array.isArray(state.worshipItems) ? state.worshipItems : [];
  if (state.worshipDenomination && state.worshipDenomination !== 'all') {
    items = items.filter((item) => item.denominationGroup === state.worshipDenomination);
  }
  if (state.worshipTopic && state.worshipTopic !== 'all') {
    items = items.filter((item) => Array.isArray(item.topics) && item.topics.includes(state.worshipTopic));
  }
  const q = String(state.worshipQuery || '').trim();
  if (q) {
    const corpus = items.map((item) => ({
      id: item.id,
      type: 'worship',
      title: item.title,
      subtitle: `${item.sourceName} ${item.domain}`,
      body: `${item.denomination} ${item.publishedAt || ''}`,
      tags: item.topics || [],
      raw: item
    }));
    items = fuzzySearchItems(corpus, q, { limit: 120 }).map((r) => r.item.raw);
  }
  return items;
}

function renderResultsHtml(ctx) {
  const { state, cloud } = ctx;
  const items = getFilteredItems(state);

  if (state.worshipLoading && items.length === 0) {
    return `<div class="empty-state"><span>불러오는 중...</span></div>`;
  }
  if (state.worshipError && items.length === 0) {
    return `
      <div class="empty-state">
        <span>${esc(state.worshipError)}</span>
        <button type="button" class="btn btn-sm" id="btn-worship-retry">다시 시도</button>
      </div>`;
  }
  if (items.length === 0) {
    return `<div class="empty-state"><span>조건에 맞는 링크가 없습니다</span></div>`;
  }

  return `
    <div class="list-stack">
      ${items
        .map((item) => {
          const isBm = cloud.isBookmarked(`worship:${item.id}`);
          const metaPrefix = [item.sourceName, item.domain, item.denomination].filter(Boolean).join(' · ');
          const metaHtml = item.publishedAt
            ? `${esc(metaPrefix)} · <span class="nowrap">${esc(item.publishedAt)}</span>`
            : esc(metaPrefix);
          return `
            <div class="list-row worship-row">
              <a
                class="worship-row-link"
                href="${esc(item.url)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                <div class="list-row-title worship-title">${esc(item.title)}</div>
                <div class="list-row-meta">${metaHtml}</div>
              </a>
              <div class="list-row-actions worship-row-actions">
                <span class="soft worship-ext-icon" aria-hidden="true">${icon('external', 13)}</span>
                <button
                  type="button"
                  class="icon-btn"
                  data-worship-bm="${esc(item.id)}"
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

function bindResultEvents(ctx, scope) {
  if (!scope) return;
  const { state, openBookmarkModal } = ctx;

  const retryBtn = scope.querySelector('#btn-worship-retry');
  if (retryBtn) {
    retryBtn.onclick = () => ensureWorshipDirectoryLoaded(ctx, { forceRefresh: true });
  }

  scope.querySelectorAll('[data-worship-bm]').forEach((el) => {
    el.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.worshipBm;
      const item = (state.worshipItems || []).find((x) => x.id === id);
      if (!item) return;
      openBookmarkModal({
        type: 'worship',
        refKey: `worship:${item.id}`,
        title: item.title,
        content: item.url,
        tags: [TOPIC_LABEL[item.topic] || '예배'],
        note: `${item.sourceName} · ${item.domain} · ${item.denomination}`
      });
    };
  });
}

function refreshWorshipDom(ctx) {
  const { state } = ctx;
  const resultsEl = document.getElementById('worship-results');
  const countEl = document.getElementById('worship-count');
  const refreshBtn = document.getElementById('btn-worship-refresh');

  if (countEl) {
    const count = getFilteredItems(state).length;
    countEl.textContent = state.worshipLoaded ? `${count}` : '';
  }
  if (refreshBtn) {
    refreshBtn.disabled = Boolean(state.worshipLoading);
    const svg = refreshBtn.querySelector('svg');
    if (svg) svg.classList.toggle('icon-spin', Boolean(state.worshipLoading));
  }
  if (resultsEl) {
    resultsEl.innerHTML = renderResultsHtml(ctx);
    bindResultEvents(ctx, resultsEl);
  }
}

export async function ensureWorshipDirectoryLoaded(
  ctx,
  { forceRefresh = false, onDone = null } = {}
) {
  const { state } = ctx;
  if (!forceRefresh && state.worshipLoaded) {
    onDone?.();
    return;
  }

  const seq = ++fetchSeq;
  state.worshipLoading = true;
  state.worshipError = '';
  refreshWorshipDom(ctx);

  const params = new URLSearchParams();
  if (forceRefresh) params.set('refresh', '1');

  try {
    const qs = params.toString();
    const res = await fetch(`/api/worship-orders/live${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (seq !== fetchSeq) return;

    state.worshipItems = Array.isArray(data.items) ? data.items : [];
    state.worshipSources = Array.isArray(data.sources) ? data.sources : [];
    state.worshipFetchedAt = data.fetchedAt || '';
    state.worshipLoaded = true;
    state.worshipError = '';
    if (forceRefresh) showToast('최신 목록으로 갱신되었습니다.');
  } catch {
    if (seq !== fetchSeq) return;
    state.worshipError = '목록을 불러오지 못했습니다.';
    if (forceRefresh) showToast('갱신에 실패했습니다.');
  } finally {
    if (seq === fetchSeq) {
      state.worshipLoading = false;
      refreshWorshipDom(ctx);
      onDone?.();
    }
  }
}

export function renderWorship(ctx) {
  const { state } = ctx;
  const count = getFilteredItems(state).length;

  return `
    <div class="reading-col stack-md">
      <div class="toolbar">
        <div class="inline-row">
          <h1 style="font-size:18px;font-weight:600;letter-spacing:-0.02em;">예배순서지</h1>
          <span class="soft" id="worship-count" style="font-size:12.5px;">${state.worshipLoaded ? count : ''}</span>
        </div>
        <button
          type="button"
          class="icon-btn"
          id="btn-worship-refresh"
          title="새로고침"
          aria-label="새로고침"
          ${state.worshipLoading ? 'disabled' : ''}
        >
          ${icon('refresh', 15)}
        </button>
      </div>

      <div class="stack-sm">
        <form id="worship-search-form" class="search-field" role="search">
          <span class="search-icon">${icon('search', 15)}</span>
          <input
            class="input"
            id="worship-search-input"
            value="${esc(state.worshipQuery)}"
            placeholder="제목, 교회, 도메인 검색"
            autocomplete="off"
          />
          <span class="search-trailing">
            <button
              type="button"
              class="icon-btn"
              id="btn-worship-clear"
              aria-label="지우기"
              style="${state.worshipQuery ? '' : 'display:none;'}"
            >
              ${icon('close', 14)}
            </button>
          </span>
        </form>

        <div class="segmented" role="tablist" aria-label="교단 필터">
          ${DENOMINATIONS.map(
            ([id, lbl]) =>
              `<button type="button" class="${state.worshipDenomination === id ? 'active' : ''}" data-w-denom="${id}">${lbl}</button>`
          ).join('')}
        </div>

        <div class="pill-row" aria-label="주제 필터">
          ${TOPICS.map(
            ([id, lbl]) =>
              `<button type="button" class="chip ${state.worshipTopic === id ? 'active' : ''}" data-w-topic="${id}">${lbl}</button>`
          ).join('')}
        </div>
      </div>

      <div id="worship-results">${renderResultsHtml(ctx)}</div>
    </div>
  `;
}

export function mountWorship(ctx) {
  const { state, render } = ctx;

  const refreshBtn = document.getElementById('btn-worship-refresh');
  if (refreshBtn) {
    if (state.worshipLoading) refreshBtn.querySelector('svg')?.classList.add('icon-spin');
    refreshBtn.onclick = () => ensureWorshipDirectoryLoaded(ctx, { forceRefresh: true });
  }

  const input = document.getElementById('worship-search-input');
  const clearBtn = document.getElementById('btn-worship-clear');
  bindImeInput(input, (value) => {
    state.worshipQuery = value;
    if (clearBtn) clearBtn.style.display = value ? '' : 'none';
    refreshWorshipDom(ctx);
  });

  if (clearBtn) {
    clearBtn.onclick = () => {
      if (input) input.value = '';
      state.worshipQuery = '';
      clearBtn.style.display = 'none';
      refreshWorshipDom(ctx);
      input?.focus();
    };
  }

  const form = document.getElementById('worship-search-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      state.worshipQuery = (input?.value || '').trim();
      refreshWorshipDom(ctx);
      if (!state.worshipLoaded && !state.worshipLoading) {
        ensureWorshipDirectoryLoaded(ctx);
      }
    };
  }

  document.querySelectorAll('[data-w-denom]').forEach((el) => {
    el.onclick = () => {
      state.worshipDenomination = el.dataset.wDenom;
      render();
    };
  });

  document.querySelectorAll('[data-w-topic]').forEach((el) => {
    el.onclick = () => {
      state.worshipTopic = el.dataset.wTopic;
      render();
    };
  });

  bindResultEvents(ctx, document.getElementById('worship-results'));

  if (!state.worshipLoaded && !state.worshipLoading) {
    ensureWorshipDirectoryLoaded(ctx);
  }
}
