/**
 * Hymns View — Split-Pane Catalog, Sheet Controls & YouTube Links
 */

import { HYMNS } from '../data.js';
import {
  buildYoutubeEmbedUrl, buildYoutubeSearchUrl, buildYoutubeWatchUrl,
  extractYoutubeVideoId, getAllHymnEntries, getHymnEntry,
  OFFICIAL_HYMN_KOREA_URL, searchHymnCatalog
} from '../hymnCatalog.js';
import { BUILT_IN_SCORE_COUNT, getHymnScore } from '../hymnScores.js';
import { HYMN_RANGES } from '../state.js';
import { bindImeInput, esc, icon, showToast } from '../ui/dom.js';
import { mountHymnSheet } from '../ui/hymnSheet.js';

function renderCatalogHtml(ctx) {
  const { state, cloud } = ctx;
  const query = state.hymnSearchQuery.trim();
  const all = getAllHymnEntries();
  let list;

  if (query) {
    list = searchHymnCatalog(query, { limit: 80 })
      .map((r) => r.entry)
      .filter((e) => {
        if (state.hymnFilterMode === 'builtin') return e.hasBuiltInScore;
        if (state.hymnFilterMode === 'linked') return Boolean(cloud.getHymnLink(e.number));
        return true;
      });
  } else if (state.hymnFilterMode === 'builtin') {
    list = all.filter((e) => e.hasBuiltInScore);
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
          const isActive = !state.customAbcHymn && e.number === state.activeHymnNumber;
          const hasLink = Boolean(cloud.getHymnLink(e.number));
          const marks = `${e.hasBuiltInScore ? '♪' : ''}${hasLink ? ' ▶' : ''}`.trim();
          return `
            <button type="button" class="list-row ${isActive ? 'active' : ''}" data-hymn-num="${e.number}" style="padding:8px 11px;">
              <div class="list-row-main">
                <div class="list-row-title">${e.number}장 ${esc(e.title)}</div>
              </div>
              ${marks ? `<span class="soft" style="font-size:11px;flex-shrink:0;">${marks}</span>` : ''}
            </button>`;
        })
        .join('')}
    </div>
  `;
}

function bindHymnItems(ctx, scope) {
  if (!scope) return;
  const { state, audio, render } = ctx;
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
  const builtIn = entry.builtIn || null;
  const scoreData = state.customAbcHymn
    ? { tune: 'ABC', abc: state.customAbcHymn.abc }
    : getHymnScore(entry.number);
  const hasScore = Boolean(scoreData?.abc);
  const playId = state.customAbcHymn ? 'custom-abc' : entry.number;
  const isPlaying = state.playingHymnNumber === playId;
  const isBm = !state.customAbcHymn && cloud.isBookmarked(`hymn:${entry.number}`);
  const linked = !state.customAbcHymn ? cloud.getHymnLink(entry.number) : null;
  const embedUrl = linked ? buildYoutubeEmbedUrl(linked.youtubeId) : null;
  const watchUrl = linked ? buildYoutubeWatchUrl(linked.youtubeId) : null;
  const linkedCount = cloud.getHymnLinkCount();
  const titleText = state.customAbcHymn ? state.customAbcHymn.title : `${entry.number}장 ${entry.title}`;
  const metaParts = state.customAbcHymn
    ? ['ABC 악보']
    : [entry.category, entry.oldNumber ? `통일 ${entry.oldNumber}장` : '', scoreData?.tune || ''].filter(Boolean);
  const transLbl = state.hymnTranspose === 0 ? '원키' : state.hymnTranspose > 0 ? `+${state.hymnTranspose}` : `${state.hymnTranspose}`;
  const tempoPct = Math.round(state.hymnTempoScale * 100);

  return `
    <div class="split-pane">
      <aside class="split-sidebar no-print">
        <div class="search-field">
          <span class="search-icon">${icon('search', 15)}</span>
          <input class="input" id="hymn-search-input" value="${esc(state.hymnSearchQuery)}" placeholder="장수, 제목 검색" autocomplete="off" />
          <span class="search-trailing">
            <button type="button" class="icon-btn" id="btn-clear-hymn-search" aria-label="지우기" style="${state.hymnSearchQuery ? '' : 'display:none;'}">${icon('close', 14)}</button>
          </span>
        </div>

        <div class="segmented" style="width:100%;justify-content:space-between;">
          <button type="button" class="${state.hymnFilterMode === 'all' ? 'active' : ''}" data-hymn-filter="all" style="flex:1;">전체</button>
          <button type="button" class="${state.hymnFilterMode === 'builtin' ? 'active' : ''}" data-hymn-filter="builtin" style="flex:1;">악보 ${BUILT_IN_SCORE_COUNT}</button>
          <button type="button" class="${state.hymnFilterMode === 'linked' ? 'active' : ''}" data-hymn-filter="linked" style="flex:1;">영상 ${linkedCount}</button>
        </div>

        ${
          state.hymnFilterMode === 'all' && !state.hymnSearchQuery.trim()
            ? `<div class="pill-row">${HYMN_RANGES.map((r, i) => `<button type="button" class="chip ${state.hymnRangeIdx === i ? 'active' : ''}" data-hymn-range="${i}">${r.short}</button>`).join('')}</div>`
            : ''
        }

        <div id="hymn-list-results">${renderCatalogHtml(ctx)}</div>
      </aside>

      <div class="stack-md">
        ${
          state.showAbcImporter
            ? `<div class="surface no-print stack-sm">
                <div class="between">
                  <strong style="font-size:13.5px;">ABC 악보 불러오기</strong>
                  <button type="button" class="icon-btn" id="btn-close-abc-importer" aria-label="닫기">${icon('close', 15)}</button>
                </div>
                <label class="btn btn-sm" style="align-self:flex-start;cursor:pointer;">${icon('upload', 13)} .abc 파일<input type="file" id="input-abc-file" accept=".abc,.txt" hidden /></label>
                <textarea class="textarea" id="textarea-abc-input" placeholder="X:1&#10;T:Title&#10;M:4/4&#10;K:G&#10;..."></textarea>
                <div class="inline-row" style="justify-content:flex-end;">
                  ${state.customAbcHymn ? '<button type="button" class="btn btn-sm" id="btn-reset-abc">기본 곡</button>' : ''}
                  <button type="button" class="btn btn-sm btn-primary" id="btn-apply-abc">적용</button>
                </div>
              </div>`
            : ''
        }

        <article class="sheet-paper stack-md">
          <div class="sheet-head" style="padding-bottom:14px;">
            <div style="min-width:0;flex:1;">
              <h1>${esc(titleText)}</h1>
              <div class="sheet-meta">${esc(metaParts.join(' · '))}</div>
            </div>
            <div class="inline-row no-print" style="gap:4px;">
              ${hasScore ? `<button type="button" class="btn btn-sm ${isPlaying ? 'active' : 'btn-primary'}" id="btn-play-hymn">${icon(isPlaying ? 'stop' : 'play', 13)} ${isPlaying ? '정지' : '재생'}</button>` : ''}
              ${!state.customAbcHymn ? `<button type="button" class="icon-btn" id="btn-hymn-bm" aria-label="북마크" title="북마크">${icon(isBm ? 'bookmarkFilled' : 'bookmark', 15)}</button>` : ''}
              ${hasScore ? `<button type="button" class="icon-btn" id="btn-print-sheet" aria-label="인쇄" title="인쇄">${icon('print', 15)}</button>` : ''}
              <button type="button" class="btn btn-sm btn-ghost" id="btn-toggle-abc-importer">ABC</button>
            </div>
          </div>

          ${
            !state.customAbcHymn
              ? `<div class="hymn-links no-print">
                  <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'sheet_piano'))}" target="_blank" rel="noopener noreferrer">YouTube 악보 ${icon('external', 12)}</a>
                  <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'piano_mr'))}" target="_blank" rel="noopener noreferrer">피아노 MR ${icon('external', 12)}</a>
                  <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'lyrics_worship'))}" target="_blank" rel="noopener noreferrer">찬양 ${icon('external', 12)}</a>
                  <a class="btn btn-sm btn-ghost" href="${esc(OFFICIAL_HYMN_KOREA_URL)}" target="_blank" rel="noopener noreferrer">찬송가공회 ${icon('external', 12)}</a>
                  ${cloud.isAdmin() ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-toggle-hymn-link-form">${linked ? '영상 수정' : '영상 연결'}</button>` : ''}
                </div>`
              : ''
          }

          ${
            cloud.isAdmin() && state.showHymnLinkForm && !state.customAbcHymn
              ? `<form id="hymn-link-form" class="surface no-print stack-sm" style="background:var(--surface-2);">
                  <div class="field"><label>YouTube URL 또는 ID</label><input class="input" id="input-hymn-yt-url" value="${esc(linked ? `https://www.youtube.com/watch?v=${linked.youtubeId}` : '')}" required /></div>
                  <div class="meta-grid">
                    <div class="field"><label>채널명</label><input class="input" id="input-hymn-yt-channel" maxlength="100" value="${esc(linked?.channelName || '')}" required /></div>
                    <div class="field"><label>제목</label><input class="input" id="input-hymn-yt-title" maxlength="160" value="${esc(linked?.videoTitle || '')}" /></div>
                  </div>
                  <div class="field"><label>저작권 메모</label><input class="input" id="input-hymn-yt-license" maxlength="240" value="${esc(linked?.licenseNote || '')}" required /></div>
                  <div class="inline-row" style="justify-content:flex-end;">
                    ${linked ? '<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-delete-hymn-link">해제</button>' : ''}
                    <button type="submit" class="btn btn-sm btn-primary">저장</button>
                  </div>
                </form>`
              : ''
          }

          ${
            embedUrl
              ? `<div class="stack-sm no-print">
                  <div class="between">
                    <span class="soft" style="font-size:12px;">${esc(linked.channelName)}${linked.videoTitle ? ` · ${esc(linked.videoTitle)}` : ''}</span>
                    ${watchUrl ? `<a class="btn btn-sm btn-ghost" href="${esc(watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube ${icon('external', 12)}</a>` : ''}
                  </div>
                  <div class="yt-embed-wrap"><iframe src="${esc(embedUrl)}" title="${esc(linked.videoTitle || titleText)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
                </div>`
              : ''
          }

          ${
            hasScore
              ? `
              <div class="transport-bar no-print">
                <div class="toolbar">
                  <div class="segmented">
                    ${[
                      ['melodyLead', '멜로디'],
                      ['melodyOnly', '주선율'],
                      ['chord', '4성부'],
                      ['arpeggio', '아르페지오']
                    ].map(([id, lbl]) => `<button type="button" class="${state.hymnPianoStyle === id ? 'active' : ''}" data-piano-style="${id}">${lbl}</button>`).join('')}
                  </div>
                  <div class="inline-row" style="flex-wrap:wrap;gap:6px;">
                    <div class="stepper"><button type="button" id="btn-trans-down" aria-label="반음 내림">-</button><span>${transLbl}</span><button type="button" id="btn-trans-up" aria-label="반음 올림">+</button></div>
                    <div class="stepper"><button type="button" id="btn-tempo-down" aria-label="느리게">-</button><span>${tempoPct}%</span><button type="button" id="btn-tempo-up" aria-label="빠르게">+</button></div>
                    <div class="segmented">
                      ${[['both', '악보+가사'], ['sheet', '악보'], ['lyrics', '가사']].map(([id, lbl]) => `<button type="button" class="${state.hymnViewMode === id ? 'active' : ''}" data-hymn-view="${id}">${lbl}</button>`).join('')}
                    </div>
                  </div>
                </div>
                <div class="inline-row" style="gap:10px;">
                  <div class="piano-progress-track" style="flex:1;"><div class="piano-progress-fill" id="piano-progress-fill"></div></div>
                  <span class="soft" id="piano-time-text" style="font-size:11px;white-space:nowrap;">0:00 / 0:00</span>
                </div>
                <div class="piano-sel-bar" id="piano-selection-bar"></div>
              </div>

              ${state.hymnViewMode !== 'lyrics' ? `<div class="hymn-sheet-paper" id="hymn-sheet-canvas" aria-label="찬송가 악보"></div>` : ''}
              ${state.hymnViewMode !== 'sheet' && !state.customAbcHymn && builtIn ? `<div class="hymn-lyrics">${builtIn.lyrics.map((s) => `<p class="scripture-font">${esc(s)}</p>`).join('')}</div>` : ''}
            `
              : `<p class="soft" style="font-size:13px;">내장 악보가 없는 곡입니다. 위 YouTube·찬송가공회 링크나 ABC 불러오기를 이용해 주세요.</p>`
          }
        </article>
      </div>
    </div>
  `;
}

export function mountHymns(ctx) {
  const { state, cloud, audio, render, openBookmarkModal } = ctx;
  const entry = getHymnEntry(state.activeHymnNumber) || getHymnEntry(HYMNS[0].number);
  const builtIn = entry.builtIn || null;
  const playId = state.customAbcHymn ? 'custom-abc' : entry.number;
  const scoreData = state.customAbcHymn ? { abc: state.customAbcHymn.abc } : getHymnScore(entry.number);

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
  document.querySelectorAll('[data-hymn-filter]').forEach((el) => {
    el.onclick = () => { state.hymnFilterMode = el.dataset.hymnFilter; render(); };
  });
  document.querySelectorAll('[data-hymn-range]').forEach((el) => {
    el.onclick = () => { state.hymnRangeIdx = parseInt(el.dataset.hymnRange, 10) || 0; render(); };
  });

  mountHymnSheet(ctx, { builtIn, playId, scoreData });

  const stopAndRender = (fn) => { audio.stopHymn(); state.playingHymnNumber = null; fn(); render(); };
  const bindId = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };

  document.querySelectorAll('[data-piano-style]').forEach((el) => {
    el.onclick = () => stopAndRender(() => { state.hymnPianoStyle = el.dataset.pianoStyle; });
  });
  document.querySelectorAll('[data-hymn-view]').forEach((el) => {
    el.onclick = () => { state.hymnViewMode = el.dataset.hymnView; render(); };
  });
  bindId('btn-trans-down', () => stopAndRender(() => { state.hymnTranspose = Math.max(-4, state.hymnTranspose - 1); }));
  bindId('btn-trans-up', () => stopAndRender(() => { state.hymnTranspose = Math.min(4, state.hymnTranspose + 1); }));
  bindId('btn-tempo-down', () => stopAndRender(() => { state.hymnTempoScale = Math.max(0.75, Number((state.hymnTempoScale - 0.05).toFixed(2))); }));
  bindId('btn-tempo-up', () => stopAndRender(() => { state.hymnTempoScale = Math.min(1.25, Number((state.hymnTempoScale + 0.05).toFixed(2))); }));
  bindId('btn-print-sheet', () => window.print());
  bindId('btn-toggle-abc-importer', () => { state.showAbcImporter = !state.showAbcImporter; render(); });
  bindId('btn-close-abc-importer', () => { state.showAbcImporter = false; render(); });
  bindId('btn-reset-abc', () => stopAndRender(() => { state.customAbcHymn = null; state.showAbcImporter = false; }));
  bindId('btn-toggle-hymn-link-form', () => { state.showHymnLinkForm = !state.showHymnLinkForm; render(); });

  const abcFileIn = document.getElementById('input-abc-file');
  if (abcFileIn) {
    abcFileIn.onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const ta = document.getElementById('textarea-abc-input');
      if (ta) ta.value = await f.text();
    };
  }
  bindId('btn-apply-abc', () => {
    const raw = document.getElementById('textarea-abc-input')?.value?.trim();
    if (!raw) return showToast('ABC 악보를 입력해 주세요.');
    const title = raw.match(/^T:\s*(.+)$/m)?.[1]?.trim() || '불러온 악보';
    stopAndRender(() => { state.customAbcHymn = { title, abc: raw }; state.showAbcImporter = false; state.hymnViewMode = 'both'; });
    showToast(`"${title}" 불러옴`);
  });

  bindId('btn-hymn-bm', () => {
    openBookmarkModal({
      type: 'hymn',
      refKey: `hymn:${entry.number}`,
      title: `새찬송가 ${entry.number}장 — ${entry.title}`,
      content: builtIn?.lyrics?.[0] || `${entry.number}장 ${entry.title}`,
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
