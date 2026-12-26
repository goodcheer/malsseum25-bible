/**
 * Worship Order Importer — Hapdong-Verified Live Search, URL Fetch & Paste Parser
 */

import { esc, icon, showToast } from './dom.js';
import { parseWorshipOrderText } from '../worshipParser.js';

export async function performLiveWorshipSearch(ctx, query) {
  const { state, render } = ctx;
  state.liveSearchQuery = query;
  state.liveFetching = true;
  state.liveSearchStatus = '검색 중...';
  render();
  try {
    const res = await fetch(`/api/worship-orders/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    state.liveSearchResults = data.results || [];
    state.liveSearchStatus = data.message || `${state.liveSearchResults.length}건`;
  } catch (err) {
    state.liveSearchStatus = err.message || '검색 오류';
  } finally {
    state.liveFetching = false;
    render();
  }
}

async function fetchWorshipOrderFromUrl(ctx, url, title = '') {
  const { state, cloud, render, ensureApprovedUser } = ctx;
  state.liveFetching = true;
  state.liveVerificationError = '';
  state.liveSearchStatus = '검증 중...';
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
        state.liveVerificationError = data.error || '예장합동 소속 검증에 실패했습니다.';
        state.liveSearchStatus = '';
        showToast('교단 검증 실패');
        return;
      }
      throw new Error(data.error || '가져오기 실패');
    }
    const user = await ensureApprovedUser();
    if (!user) return;
    const saved = await cloud.saveWorshipOrder(data.order);
    state.activeOrderId = saved.id;
    state.worshipCategory = 'ALL';
    state.showLiveImporter = false;
    state.liveVerificationError = '';
    showToast(`"${saved.title}" 저장됨`);
  } catch (err) {
    state.liveSearchStatus = err.message || '수집 실패';
    showToast('수집에 실패했습니다.');
  } finally {
    state.liveFetching = false;
    render();
  }
}

export function renderWorshipImporter(state) {
  const tab = state.worshipImportTab || 'search';
  return `
    <div class="surface no-print stack-sm">
      <div class="between">
        <div class="inline-row">
          <strong style="font-size:13.5px;">순서지 가져오기</strong>
          <span class="badge-subtle">예장합동 전용</span>
        </div>
        <button type="button" class="icon-btn" id="btn-close-importer" aria-label="닫기">${icon('close', 15)}</button>
      </div>

      <div class="segmented" role="tablist">
        ${[
          ['search', '검색'],
          ['url', 'URL'],
          ['text', '붙여넣기']
        ]
          .map(
            ([id, lbl]) =>
              `<button type="button" class="${tab === id ? 'active' : ''}" data-import-tab="${id}">${lbl}</button>`
          )
          .join('')}
      </div>

      ${
        state.liveVerificationError
          ? `<div role="alert" class="banner banner-danger" style="margin-top:0;">${esc(state.liveVerificationError)}</div>`
          : ''
      }

      ${
        tab === 'search'
          ? `
            <form id="live-search-form" class="inline-row">
              <input class="input" id="live-search-input" value="${esc(state.liveSearchQuery)}" placeholder="추도예배, 분당우리교회" />
              <button class="btn btn-primary" type="submit" ${state.liveFetching ? 'disabled' : ''}>${state.liveFetching ? '...' : '검색'}</button>
            </form>
            ${state.liveSearchStatus ? `<div class="soft" style="font-size:12px;">${esc(state.liveSearchStatus)}</div>` : ''}
            ${
              state.liveSearchResults.length
                ? `<div class="list-stack" style="max-height:220px;overflow-y:auto;">
                    ${state.liveSearchResults
                      .map(
                        (item, idx) => `
                        <div class="list-row" style="align-items:center;">
                          <div class="list-row-main">
                            <div class="list-row-title">${esc(item.title)}</div>
                            <div class="list-row-meta">${esc(item.source)}</div>
                          </div>
                          <button type="button" class="btn btn-sm" data-fetch-result="${idx}">가져오기</button>
                        </div>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          `
          : tab === 'url'
          ? `
            <form id="live-url-form" class="inline-row">
              <input class="input" id="live-url-input" placeholder="https://..." />
              <button class="btn btn-primary" type="submit" ${state.liveFetching ? 'disabled' : ''}>수집</button>
            </form>
          `
          : `
            <textarea class="textarea" id="paste-order-text" placeholder="대한예수교장로회(합동) 교회 예배순서지 본문"></textarea>
            <div style="display:flex;justify-content:flex-end;">
              <button type="button" class="btn btn-primary btn-sm" id="btn-parse-pasted">검증·저장</button>
            </div>
          `
      }
    </div>
  `;
}

export function mountWorshipImporter(ctx) {
  const { state, cloud, render, ensureApprovedUser } = ctx;

  const closeImp = document.getElementById('btn-close-importer');
  if (closeImp) closeImp.onclick = () => { state.showLiveImporter = false; render(); };

  document.querySelectorAll('[data-import-tab]').forEach((el) => {
    el.onclick = () => { state.worshipImportTab = el.dataset.importTab; render(); };
  });

  const searchForm = document.getElementById('live-search-form');
  if (searchForm) {
    searchForm.onsubmit = (e) => {
      e.preventDefault();
      performLiveWorshipSearch(ctx, document.getElementById('live-search-input').value);
    };
  }
  document.querySelectorAll('[data-fetch-result]').forEach((el) => {
    el.onclick = () => {
      const item = state.liveSearchResults[parseInt(el.dataset.fetchResult, 10)];
      if (item) fetchWorshipOrderFromUrl(ctx, item.link, item.title);
    };
  });
  const urlForm = document.getElementById('live-url-form');
  if (urlForm) {
    urlForm.onsubmit = (e) => {
      e.preventDefault();
      const url = document.getElementById('live-url-input').value.trim();
      if (url) fetchWorshipOrderFromUrl(ctx, url);
    };
  }
  const parseBtn = document.getElementById('btn-parse-pasted');
  if (parseBtn) {
    parseBtn.onclick = async () => {
      const raw = document.getElementById('paste-order-text')?.value.trim();
      if (!raw) return showToast('본문을 붙여넣어 주세요.');
      state.liveVerificationError = '';
      let order;
      try {
        order = parseWorshipOrderText(raw, { sourceName: '직접 붙여넣기', requireHapdong: true });
      } catch (err) {
        state.liveVerificationError = err.message;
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
        showToast(`"${saved.title}" 저장됨`);
        render();
      } catch (err) {
        state.liveVerificationError = err.message || '저장에 실패했습니다.';
        render();
      }
    };
  }
}
