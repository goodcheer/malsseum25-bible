/**
 * Search View — Unified Korean Fuzzy Search (IME-safe via bindImeInput)
 */

import { highlightText } from '../fuzzySearch.js';
import { runUnifiedSearch } from '../state.js';
import { bindImeInput, bindInfoPopovers, esc, icon, renderHymnSearchNoticeHtml } from '../ui/dom.js';
import { ensureWorshipDirectoryLoaded } from './worship.js';

let lastSearchResults = [];

const TYPE_LABEL = {
  bible: '성경',
  hymn: '찬송',
  worship: '예배'
};

function renderResultsHtml(ctx) {
  const { state, cloud } = ctx;
  const query = state.searchQuery.trim();
  if (!query) {
    lastSearchResults = [];
    return `<div class="empty-state">${icon('search', 22)}<span>검색어를 입력하세요</span></div>`;
  }

  const results = runUnifiedSearch(cloud, query, state.searchCategory, 50);
  lastSearchResults = results;

  if (results.length === 0) {
    return `<div class="empty-state"><span>"${esc(query)}" 결과 없음</span></div>`;
  }

  return `
    <div class="soft" style="font-size:12px;margin-bottom:8px;">${results.length}건</div>
    <div class="list-stack">
      ${results
        .map(
          (r, idx) => `
          <button type="button" class="list-row" data-result-idx="${idx}">
            <div class="list-row-main">
              <div class="inline-row" style="gap:6px;">
                <span class="badge-subtle">${TYPE_LABEL[r.item.type] || esc(r.item.type)}</span>
                <span class="list-row-title">${highlightText(r.item.title, r.matchedTerms)}</span>
              </div>
              ${r.item.subtitle ? `<div class="list-row-meta">${highlightText(r.item.subtitle, r.matchedTerms)}</div>` : ''}
              <div class="list-row-snippet">${highlightText((r.item.body || '').slice(0, 220), r.matchedTerms)}</div>
            </div>
          </button>`
        )
        .join('')}
    </div>
  `;
}

function bindResultEvents(ctx, scope) {
  if (!scope) return;
  scope.querySelectorAll('[data-result-idx]').forEach((el) => {
    el.onclick = () => {
      const r = lastSearchResults[parseInt(el.dataset.resultIdx, 10)];
      if (r?.item?.action) ctx.navigateTo(r.item.action);
    };
  });
}

export function refreshSearchResults(ctx) {
  const resultsEl = document.getElementById('fuzzy-search-results');
  if (!resultsEl) return;
  resultsEl.innerHTML = renderResultsHtml(ctx);
  bindResultEvents(ctx, resultsEl);
}

export function renderSearch(ctx) {
  const { state } = ctx;
  return `
    <div class="reading-col stack-md">
      <div class="stack-sm">
        <div class="search-field-group">
          <div class="search-field">
            <span class="search-icon">${icon('search', 15)}</span>
            <input
              class="input"
              id="fuzzy-search-input"
              value="${esc(state.searchQuery)}"
              placeholder="성경, 찬송가(장수·제목), 예배순서지 (예: 요 3:16, ㅇㅎㅂㅇ)"
              autocomplete="off"
            />
            <span class="search-trailing">
              <button type="button" class="icon-btn" id="btn-clear-search" aria-label="지우기" style="${state.searchQuery ? '' : 'display:none;'}">
                ${icon('close', 14)}
              </button>
            </span>
          </div>
          ${state.searchCategory === 'all' || state.searchCategory === 'hymn' ? renderHymnSearchNoticeHtml('search-lyrics-notice') : ''}
        </div>

        <div class="segmented" role="tablist">
          ${[
            ['all', '전체'],
            ['bible', '성경'],
            ['hymn', '찬송가'],
            ['worship', '예배']
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" class="${state.searchCategory === id ? 'active' : ''}" data-search-cat="${id}">${lbl}</button>`
            )
            .join('')}
        </div>
      </div>

      <div id="fuzzy-search-results">${renderResultsHtml(ctx)}</div>
    </div>
  `;
}

export function mountSearch(ctx) {
  const { state, render } = ctx;
  const input = document.getElementById('fuzzy-search-input');
  const clearBtn = document.getElementById('btn-clear-search');

  bindImeInput(
    input,
    (value) => {
      state.searchQuery = value;
      if (clearBtn) clearBtn.style.display = value ? '' : 'none';
      refreshSearchResults(ctx);
    },
    { debounceMs: 80 }
  );

  if (clearBtn) {
    clearBtn.onclick = () => {
      if (input) input.value = '';
      state.searchQuery = '';
      clearBtn.style.display = 'none';
      refreshSearchResults(ctx);
      input?.focus();
    };
  }

  document.querySelectorAll('[data-search-cat]').forEach((el) => {
    el.onclick = () => {
      state.searchCategory = el.dataset.searchCat;
      render();
      if (state.searchCategory === 'worship' && !state.worshipLoaded) {
        ensureWorshipDirectoryLoaded(ctx, { onDone: () => refreshSearchResults(ctx) });
      }
    };
  });

  bindResultEvents(ctx, document.getElementById('fuzzy-search-results'));
  bindInfoPopovers(document);

  if ((state.searchCategory === 'worship' || state.searchCategory === 'all') && !state.worshipLoaded && !state.worshipLoading) {
    ensureWorshipDirectoryLoaded(ctx, { onDone: () => refreshSearchResults(ctx) });
  }
}
