/**
 * Bookmarks View — Auth Gate, Approval Form, Tag Filter & IME-safe Search
 */

import { HIGHLIGHT_COLORS } from '../cloudStore.js';
import { fuzzySearchItems } from '../fuzzySearch.js';
import { resolveBookmarkNavigation } from '../state.js';
import { bindImeInput, esc, icon, showToast } from '../ui/dom.js';

function renderBookmarkResultsHtml(ctx) {
  const { state, cloud } = ctx;
  const all = cloud.listBookmarks();
  let filtered = all.filter(
    (b) => state.bookmarkTag === 'ALL' || (b.tags || []).includes(state.bookmarkTag)
  );

  if (state.bookmarkQuery.trim()) {
    const corpus = filtered.map((b) => ({
      id: b.id,
      type: 'bookmark',
      title: b.title,
      subtitle: (b.tags || []).join(' '),
      body: `${b.content || ''} ${b.note || ''}`,
      tags: b.tags || [],
      raw: b
    }));
    filtered = fuzzySearchItems(corpus, state.bookmarkQuery, { limit: 100 }).map((r) => r.item.raw);
  }

  if (filtered.length === 0) {
    return `<div class="empty-state">${icon('bookmark', 22)}<span>저장된 북마크가 없습니다</span></div>`;
  }

  return `
    <div class="list-stack">
      ${filtered
        .map((b) => {
          const nav = resolveBookmarkNavigation(b);
          const hex = HIGHLIGHT_COLORS.find((c) => c.id === b.color)?.hex || 'var(--accent)';
          const dateStr = b.createdAt ? new Date(b.createdAt).toLocaleDateString('ko-KR') : '';
          return `
            <div class="list-row" ${nav ? `data-bm-open="${esc(b.refKey)}" role="button" tabindex="0"` : ''}>
              <div class="list-row-main">
                <div class="inline-row" style="gap:7px;">
                  <span class="dot" style="background:${hex};"></span>
                  ${nav ? `<span class="badge-subtle">${esc(nav.label)}</span>` : ''}
                  <span class="list-row-title">${esc(b.title)}</span>
                </div>
                <div class="list-row-snippet ${b.type === 'worship' || /^https?:\/\//i.test(b.content || '') ? 'worship-url-snippet' : ''}">${esc(b.content)}</div>
                ${b.note ? `<div class="verse-note" style="padding-left:0;">${esc(b.note)}</div>` : ''}
                <div class="pill-row" style="margin-top:6px;">
                  ${(b.tags || []).map((t) => `<span class="badge-subtle">#${esc(t)}</span>`).join('')}
                  ${dateStr ? `<span class="soft" style="font-size:11px;">${esc(dateStr)}</span>` : ''}
                </div>
              </div>
              <div class="list-row-actions">
                ${nav?.action?.externalUrl ? `<span class="soft" style="padding:0 3px;" aria-hidden="true">${icon('external', 13)}</span>` : ''}
                <button type="button" class="icon-btn" data-bm-edit="${esc(b.refKey)}" aria-label="메모 편집" title="메모">${icon('edit', 14)}</button>
                <button type="button" class="icon-btn" data-bm-del="${esc(b.refKey)}" aria-label="삭제" title="삭제">${icon('trash', 14)}</button>
              </div>
            </div>`;
        })
        .join('')}
    </div>
  `;
}

function bindBookmarkResults(ctx, scope) {
  if (!scope) return;
  const { cloud, navigateTo, ensureApprovedUser, openBookmarkModal } = ctx;
  const openTarget = (refKey) => {
    const entry = cloud.getBookmarkByRefKey(refKey);
    const nav = resolveBookmarkNavigation(entry);
    if (nav?.action) navigateTo(nav.action);
  };

  scope.querySelectorAll('[data-bm-open]').forEach((el) => {
    el.onclick = (e) => {
      if (e.target.closest('button')) return;
      openTarget(el.dataset.bmOpen);
    };
    el.onkeydown = (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) {
        e.preventDefault();
        openTarget(el.dataset.bmOpen);
      }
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
      try {
        await cloud.removeBookmark(el.dataset.bmDel);
        showToast('삭제되었습니다.');
      } catch {
        showToast('삭제에 실패했습니다.');
      }
    };
  });
}

export function renderBookmarks(ctx) {
  const { state, cloud } = ctx;
  if (!cloud.isApprovedOrAdmin()) return '';

  const all = cloud.listBookmarks();
  const tags = cloud.allTags();

  return `
    <div class="reading-col stack-md">
      <div class="toolbar">
        <div class="inline-row">
          <h1 style="font-size:18px;font-weight:600;letter-spacing:-0.02em;">북마크</h1>
          <span class="soft" style="font-size:12.5px;">${all.length}</span>
        </div>
        <div class="inline-row">
          <button class="icon-btn" id="btn-bm-export" type="button" title="백업" aria-label="백업">${icon('download', 15)}</button>
          <label class="icon-btn" style="cursor:pointer;" title="복원" aria-label="복원">
            ${icon('upload', 15)}
            <input type="file" id="input-bm-import" accept=".json" hidden />
          </label>
        </div>
      </div>

      <div class="stack-sm">
        <div class="search-field">
          <span class="search-icon">${icon('search', 15)}</span>
          <input
            class="input"
            id="bm-search-input"
            value="${esc(state.bookmarkQuery)}"
            placeholder="북마크 검색"
            autocomplete="off"
          />
        </div>
        <div class="pill-row">
          <button type="button" class="chip ${state.bookmarkTag === 'ALL' ? 'active' : ''}" data-bm-tag="ALL">전체</button>
          ${tags
            .map(
              (t) =>
                `<button type="button" class="chip ${state.bookmarkTag === t ? 'active' : ''}" data-bm-tag="${esc(t)}">#${esc(t)}</button>`
            )
            .join('')}
        </div>
      </div>

      <div id="bm-search-results">${renderBookmarkResultsHtml(ctx)}</div>
    </div>
  `;
}

export function mountBookmarks(ctx) {
  const { state, cloud, render, ensureApprovedUser } = ctx;
  if (!cloud.isApprovedOrAdmin()) return;

  const input = document.getElementById('bm-search-input');
  bindImeInput(input, (value) => {
    state.bookmarkQuery = value;
    const resultsEl = document.getElementById('bm-search-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderBookmarkResultsHtml(ctx);
      bindBookmarkResults(ctx, resultsEl);
    }
  });

  document.querySelectorAll('[data-bm-tag]').forEach((el) => {
    el.onclick = () => { state.bookmarkTag = el.dataset.bmTag; render(); };
  });

  bindBookmarkResults(ctx, document.getElementById('bm-search-results'));

  const exportBtn = document.getElementById('btn-bm-export');
  if (exportBtn) {
    exportBtn.onclick = () => {
      const blob = new Blob([cloud.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bible25-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('백업되었습니다.');
    };
  }

  const importIn = document.getElementById('input-bm-import');
  if (importIn) {
    importIn.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        const count = await cloud.importJSON(await file.text());
        showToast(`${count}건 복원되었습니다.`);
      } catch {
        showToast('JSON 형식을 확인해 주세요.');
      }
    };
  }
}
