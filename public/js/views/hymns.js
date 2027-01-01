/**
 * Hymns View — Split-Pane 645-Hymn Catalog & Official YouTube Embed/Links
 */

import { HYMNS } from '../data.js';
import {
  buildOfficialHymnChannelSearchUrl,
  buildYoutubeSearchUrl,
  buildYoutubeWatchUrl,
  extractYoutubeVideoId,
  getAllHymnEntries,
  getHymnEntry,
  resolveHymnVideo,
  searchHymnCatalog
} from '../hymnCatalog.js';
import { HYMN_RANGES } from '../state.js';
import { bindImeInput, bindInfoPopovers, esc, icon, renderHymnSearchNoticeHtml, showToast } from '../ui/dom.js';

function renderVideoEmbedHtml(video, fallbackTitle) {
  if (!video?.embedUrl) return '';
  return `
    <div class="stack-sm no-print">
      <div class="between">
        <span class="soft" style="font-size:12px;">${esc(video.channelName)}${video.videoTitle ? ` · ${esc(video.videoTitle)}` : ''}</span>
        ${video.watchUrl ? `<a class="btn btn-sm btn-ghost" href="${esc(video.watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube ${icon('external', 12)}</a>` : ''}
      </div>
      <div class="yt-embed-wrap"><iframe src="${esc(video.embedUrl)}" title="${esc(video.videoTitle || fallbackTitle)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
    </div>
  `;
}

function renderCatalogHtml(ctx) {
  const { state, cloud } = ctx;
  const query = state.hymnSearchQuery.trim();
  const all = getAllHymnEntries();
  let list;

  if (query) {
    list = searchHymnCatalog(query, { limit: 80 })
      .map((r) => r.entry)
      .filter((e) => (state.hymnFilterMode === 'linked' ? Boolean(cloud.getHymnLink(e.number)) : true));
  } else if (state.hymnFilterMode === 'linked') {
    list = all.filter((e) => Boolean(cloud.getHymnLink(e.number)));
  } else {
    const r = HYMN_RANGES[state.hymnRangeIdx] || HYMN_RANGES[0];
    list = all.filter((e) => e.number >= r.min && e.number <= r.max);
  }

  if (!list.length) {
    return `<div class="soft" style="padding:18px 8px;text-align:center;font-size:12.5px;">결과 없음</div>`;
  }

  return `
    <div class="list-stack split-list">
      ${list
        .map((e) => {
          const isActive = e.number === state.activeHymnNumber;
          const hasLink = Boolean(cloud.getHymnLink(e.number));
          return `
            <button type="button" class="list-row ${isActive ? 'active' : ''}" data-hymn-num="${e.number}" style="padding:8px 11px;">
              <div class="list-row-main">
                <div class="list-row-title">${e.number}장 ${esc(e.title)}</div>
              </div>
              ${hasLink ? `<span class="soft" style="font-size:11px;flex-shrink:0;">▶</span>` : ''}
            </button>`;
        })
        .join('')}
    </div>
  `;
}

function bindHymnItems(ctx, scope) {
  if (!scope) return;
  const { state, render } = ctx;
  scope.querySelectorAll('[data-hymn-num]').forEach((el) => {
    el.onclick = () => {
      const num = parseInt(el.dataset.hymnNum, 10);
      if (!Number.isInteger(num)) return;
      state.activeHymnNumber = num;
      state.hymnRangeIdx = Math.min(HYMN_RANGES.length - 1, Math.floor((num - 1) / 100));
      state.showHymnLinkForm = false;
      render();
    };
  });
}

export function refreshHymnList(ctx) {
  const listEl = document.getElementById('hymn-list-results');
  if (!listEl) return;
  listEl.innerHTML = renderCatalogHtml(ctx);
  bindHymnItems(ctx, listEl);
}

export function renderHymns(ctx) {
  const { state, cloud } = ctx;
  const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
  const isBm = cloud.isBookmarked(`hymn:${entry.number}`);
  const linked = cloud.getHymnLink(entry.number);
  const video = resolveHymnVideo(entry, linked);
  const linkedCount = cloud.getHymnLinkCount();
  const showLinkedTab = linkedCount > 0 || cloud.isAdmin();
  if (!showLinkedTab && state.hymnFilterMode === 'linked') state.hymnFilterMode = 'all';
  const officialExternalUrl = entry.officialVideoId
    ? buildYoutubeWatchUrl(entry.officialVideoId)
    : buildOfficialHymnChannelSearchUrl(entry);
  const titleText = `${entry.number}장 ${entry.title}`;
  const metaParts = [entry.category, entry.oldNumber ? `통일 ${entry.oldNumber}장` : ''].filter(Boolean);

  return `
    <div class="split-pane">
      <aside class="split-sidebar no-print">
        <div class="search-field-group">
          <div class="search-field">
            <span class="search-icon">${icon('search', 15)}</span>
            <input class="input" id="hymn-search-input" value="${esc(state.hymnSearchQuery)}" placeholder="장수, 제목 검색" autocomplete="off" />
            <span class="search-trailing">
              <button type="button" class="icon-btn" id="btn-clear-hymn-search" aria-label="지우기" style="${state.hymnSearchQuery ? '' : 'display:none;'}">${icon('close', 14)}</button>
            </span>
          </div>
          ${renderHymnSearchNoticeHtml('hymn-lyrics-notice')}
        </div>

        ${
          showLinkedTab
            ? `<div class="segmented" style="width:100%;justify-content:space-between;">
                <button type="button" class="${state.hymnFilterMode === 'all' ? 'active' : ''}" data-hymn-filter="all" style="flex:1;">전체 645</button>
                <button type="button" class="${state.hymnFilterMode === 'linked' ? 'active' : ''}" data-hymn-filter="linked" style="flex:1;">연결 ${linkedCount}</button>
              </div>`
            : ''
        }

        ${
          state.hymnFilterMode === 'all' && !state.hymnSearchQuery.trim()
            ? `<div class="pill-row">${HYMN_RANGES.map((r, i) => `<button type="button" class="chip ${state.hymnRangeIdx === i ? 'active' : ''}" data-hymn-range="${i}">${r.short}</button>`).join('')}</div>`
            : ''
        }

        <div id="hymn-list-results">${renderCatalogHtml(ctx)}</div>
      </aside>

      <div class="stack-md">
        <article class="sheet-paper stack-md">
          <div class="sheet-head" style="padding-bottom:14px;">
            <div style="min-width:0;flex:1;">
              <h1>${esc(titleText)}</h1>
              <div class="sheet-meta">${esc(metaParts.join(' · '))}</div>
            </div>
            <div class="inline-row no-print" style="gap:4px;">
              <button type="button" class="icon-btn" id="btn-hymn-bm" aria-label="북마크" title="북마크">${icon(isBm ? 'bookmarkFilled' : 'bookmark', 15)}</button>
            </div>
          </div>

          <div class="hymn-links no-print">
            <a class="btn btn-sm btn-ghost" href="${esc(officialExternalUrl)}" target="_blank" rel="noopener noreferrer">찬송가공회 YouTube ${icon('external', 12)}</a>
            <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'sheet_piano'))}" target="_blank" rel="noopener noreferrer">YouTube 검색 ${icon('external', 12)}</a>
            ${cloud.isAdmin() ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-toggle-hymn-link-form">${linked ? '영상 수정' : '영상 연결'}</button>` : ''}
          </div>

          ${
            cloud.isAdmin() && state.showHymnLinkForm
              ? `<form id="hymn-link-form" class="surface no-print stack-sm" style="background:var(--surface-2);">
                  <div class="field"><label>YouTube URL 또는 ID</label><input class="input" id="input-hymn-yt-url" value="${esc(linked ? `https://www.youtube.com/watch?v=${linked.youtubeId}` : '')}" required /></div>
                  <div class="meta-grid">
                    <div class="field"><label>채널명</label><input class="input" id="input-hymn-yt-channel" maxlength="100" value="${esc(linked?.channelName || '(재)한국찬송가공회')}" required /></div>
                    <div class="field"><label>제목</label><input class="input" id="input-hymn-yt-title" maxlength="160" value="${esc(linked?.videoTitle || titleText)}" /></div>
                  </div>
                  <div class="field"><label>저작권 메모</label><input class="input" id="input-hymn-yt-license" maxlength="240" value="${esc(linked?.licenseNote || '공식 YouTube 채널 임베드')}" required /></div>
                  <div class="inline-row" style="justify-content:flex-end;">
                    ${linked ? '<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-delete-hymn-link">해제</button>' : ''}
                    <button type="submit" class="btn btn-sm btn-primary">저장</button>
                  </div>
                </form>`
              : ''
          }

          ${
            video
              ? renderVideoEmbedHtml(video, titleText)
              : `<p class="soft" style="font-size:13px;">연결된 YouTube 영상이 아직 없습니다. 위 찬송가공회 YouTube 링크를 이용해 주세요.</p>`
          }
        </article>
      </div>
    </div>
  `;
}

export function mountHymns(ctx) {
  const { state, cloud, render, openBookmarkModal } = ctx;
  const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);

  const searchIn = document.getElementById('hymn-search-input');
  const clearBtn = document.getElementById('btn-clear-hymn-search');
  bindImeInput(searchIn, (value) => {
    state.hymnSearchQuery = value;
    if (clearBtn) clearBtn.style.display = value ? '' : 'none';
    refreshHymnList(ctx);
  });
  if (clearBtn) {
    clearBtn.onclick = () => {
      state.hymnSearchQuery = '';
      render();
      document.getElementById('hymn-search-input')?.focus();
    };
  }
  bindHymnItems(ctx, document.getElementById('hymn-list-results'));
  bindInfoPopovers(document);
  document.querySelectorAll('[data-hymn-filter]').forEach((el) => {
    el.onclick = () => { state.hymnFilterMode = el.dataset.hymnFilter; render(); };
  });
  document.querySelectorAll('[data-hymn-range]').forEach((el) => {
    el.onclick = () => { state.hymnRangeIdx = parseInt(el.dataset.hymnRange, 10) || 0; render(); };
  });

  const bindId = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  bindId('btn-toggle-hymn-link-form', () => { state.showHymnLinkForm = !state.showHymnLinkForm; render(); });

  bindId('btn-hymn-bm', () => {
    openBookmarkModal({
      type: 'hymn',
      refKey: `hymn:${entry.number}`,
      title: `새찬송가 ${entry.number}장 — ${entry.title}`,
      content: `${entry.number}장 ${entry.title}`,
      tags: ['감사']
    });
  });

  const linkForm = document.getElementById('hymn-link-form');
  if (linkForm) {
    linkForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!cloud.isAdmin()) return;
      const rawUrl = document.getElementById('input-hymn-yt-url')?.value?.trim() || '';
      const channelName = document.getElementById('input-hymn-yt-channel')?.value?.trim() || '';
      const videoTitle = document.getElementById('input-hymn-yt-title')?.value?.trim() || '';
      const licenseNote = document.getElementById('input-hymn-yt-license')?.value?.trim() || '';
      if (!extractYoutubeVideoId(rawUrl)) return showToast('YouTube URL을 확인해 주세요.');
      try {
        await cloud.saveHymnLink({ hymnNumber: state.activeHymnNumber, youtubeUrlOrId: rawUrl, videoTitle, channelName, licenseNote });
        state.showHymnLinkForm = false;
        showToast('저장되었습니다.');
        render();
      } catch (err) {
        showToast(err?.message || '저장에 실패했습니다.');
      }
    };
  }
  bindId('btn-delete-hymn-link', async () => {
    if (!cloud.isAdmin()) return;
    try {
      await cloud.deleteHymnLink(state.activeHymnNumber);
      state.showHymnLinkForm = false;
      showToast('해제되었습니다.');
      render();
    } catch {
      showToast('해제에 실패했습니다.');
    }
  });
}
