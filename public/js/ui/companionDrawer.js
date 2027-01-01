/**
 * Global Quick Bible/Hymn Companion Drawer & In-App Split External Viewer
 *
 * - Companion Drawer: bottom sheet (mobile) / side panel (desktop) for instant
 *   Korean KRV scripture verse-range reading and YouTube hymn playback without
 *   leaving the current worship/devotional screen.
 * - Split External Viewer:
 *   - Android Capacitor APK: opens native SplitWebView for ALL domains (incl. XFO-blocked).
 *   - Web/iOS PWA: opens in-app iframe split view for 13 embeddable domains, and
 *     provides clean new-tab + paste-to-worship-mode fallback for 8 XFO-blocked domains.
 */

import { getChapterData, parseChapterKey, getAdjacentChapterKey } from '../bibleLoader.js';
import {
  buildOfficialHymnChannelSearchUrl,
  buildYoutubeSearchUrl,
  buildYoutubeWatchUrl,
  extractYoutubeVideoId,
  getHymnEntry,
  resolveHymnVideo,
  searchHymnCatalog
} from '../hymnCatalog.js';
import {
  closeNativeSplitWebView,
  hasNativeSplitWebView,
  openNativeSplitWebView,
  updateNativeSplitWebViewBounds
} from '../runtime.js';
import { extractSafeHttpUrl, getBook } from '../state.js';
import { parseScriptureRefRange } from '../worshipLocalParser.js';
import { bindImeInput, esc, icon, showToast } from './dom.js';

export function openBibleCompanion(ctx, { ref = '', chapterKey = '', verseStart = null, verseEnd = null } = {}) {
  const { state, router, render } = ctx;
  const parsed = ref ? parseScriptureRefRange(ref) : null;
  const nextKey = parsed?.chapterKey || chapterKey || state.companion.chapterKey || state.activeChapterKey || 'psa:23';
  const nextStart = parsed?.verseStart ?? verseStart ?? null;
  const nextEnd = parsed?.verseEnd ?? verseEnd ?? nextStart;

  const wasOpen = state.companion.open;
  state.companion.open = true;
  state.companion.mode = 'bible';
  state.companion.chapterKey = nextKey;
  state.companion.verseStart = nextStart;
  state.companion.verseEnd = nextEnd;
  state.companion.showFullChapter = !nextStart;
  if (!wasOpen) router?.pushOverlay?.('companion');
  syncNativeSplitBounds(state);
  render();
}

export function openHymnCompanion(ctx, hymnNumber = null) {
  const { state, router, render } = ctx;
  const num = Number(hymnNumber);
  const wasOpen = state.companion.open;
  state.companion.open = true;
  state.companion.mode = 'hymn';
  if (Number.isInteger(num) && num >= 1 && num <= 645) {
    state.companion.hymnNumber = num;
    state.companion.hymnQuery = '';
  }
  state.companion.showInlineLinkForm = false;
  if (!wasOpen) router?.pushOverlay?.('companion');
  syncNativeSplitBounds(state);
  render();
}

export function closeCompanionDrawer(ctx) {
  const { state, render } = ctx;
  if (!state.companion.open) return;
  state.companion.open = false;
  syncNativeSplitBounds(state);
  render();
}

function syncNativeSplitBounds(state) {
  if (!state.externalViewer?.open || !state.externalViewer?.nativeActive) return;
  const vh = typeof window !== 'undefined' ? window.innerHeight || 720 : 720;
  const bottomHeightPx = state.companion.open ? Math.round(vh * 0.56) : 64;
  updateNativeSplitWebViewBounds({ topOffsetPx: 54, bottomHeightPx });
}

export async function openExternalViewer(ctx, item) {
  const { state, router, render } = ctx;
  const safeUrl = extractSafeHttpUrl(item?.url || item?.externalUrl);
  if (!safeUrl) return;

  const parsedUrl = new URL(safeUrl);
  const domain = String(item?.domain || parsedUrl.hostname.replace(/^www\./, '')).toLowerCase();
  const embeddable = item?.embeddable !== false;

  state.externalViewer = {
    open: true,
    title: String(item?.title || domain),
    url: safeUrl,
    sourceName: String(item?.sourceName || domain),
    domain,
    embeddable,
    nativeActive: false,
    scriptureRef: String(item?.scriptureRef || ''),
    hymnNumber: Number.isInteger(Number(item?.hymnNumber)) ? Number(item.hymnNumber) : null
  };
  router?.pushSubView?.('externalViewer');

  if (hasNativeSplitWebView()) {
    const ok = await openNativeSplitWebView({
      url: safeUrl,
      title: state.externalViewer.title,
      topOffsetPx: 54,
      bottomHeightPx: 64
    });
    state.externalViewer.nativeActive = ok;
  }
  render();
}

export function closeExternalViewer(ctx) {
  const { state, render } = ctx;
  if (!state.externalViewer.open) return;
  const wasNative = state.externalViewer.nativeActive;
  state.externalViewer.open = false;
  state.externalViewer.nativeActive = false;
  if (wasNative) closeNativeSplitWebView();
  render();
}

export function renderExternalViewer(ctx) {
  const { state } = ctx;
  const ev = state.externalViewer;
  if (!ev?.open) return '';

  const parsedRef = ev.scriptureRef ? parseScriptureRefRange(ev.scriptureRef) : null;
  const bibleLabel = parsedRef ? parsedRef.label : '성경';
  const hymnLabel = ev.hymnNumber ? `찬송 ${ev.hymnNumber}장` : '찬송';

  return `
    <div class="ext-viewer-overlay" role="dialog" aria-modal="true" aria-label="${esc(ev.title)}">
      <header class="ext-viewer-head">
        <button type="button" class="icon-btn" id="btn-ext-back" aria-label="뒤로">${icon('chevronLeft', 18)}</button>
        <div class="ext-viewer-titles">
          <div class="ext-viewer-title">${esc(ev.title)}</div>
          <div class="ext-viewer-sub">${esc(ev.sourceName)} · ${esc(ev.domain)}</div>
        </div>
        <div class="inline-row" style="gap:4px;flex-shrink:0;">
          <a class="btn btn-sm btn-ghost" href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer" title="새 탭에서 열기">
            원문 ${icon('external', 12)}
          </a>
        </div>
      </header>

      <div class="ext-viewer-body">
        ${
          ev.nativeActive
            ? `<div class="ext-viewer-native-placeholder"><span>네이티브 웹뷰로 열려 있습니다</span></div>`
            : ev.embeddable
            ? `<iframe
                 class="ext-viewer-frame"
                 src="${esc(ev.url)}"
                 title="${esc(ev.title)}"
                 referrerpolicy="no-referrer-when-downgrade"
               ></iframe>`
            : `<div class="ext-viewer-fallback">
                 <div class="surface stack-md" style="max-width:480px;width:100%;">
                   <div class="stack-sm">
                     <strong style="font-size:15px;">${esc(ev.title)}</strong>
                     <p class="muted" style="font-size:13px;line-height:1.6;">
                       <strong>${esc(ev.sourceName)}</strong>(${esc(ev.domain)})은 보안 헤더(<code>X-Frame-Options</code>)로 웹 브라우저 내 직접 삽입을 차단합니다.
                       원문을 새 탭에서 보시거나, 본문을 복사해 아래 <strong>가정예배 진행 모드</strong>에 붙여넣으면 성경·찬송과 한 화면에서 예배할 수 있습니다.
                     </p>
                   </div>
                   <div class="inline-row" style="flex-wrap:wrap;gap:8px;">
                     <a class="btn btn-primary" href="${esc(ev.url)}" target="_blank" rel="noopener noreferrer">
                       원문 새 탭 열기 ${icon('external', 13)}
                     </a>
                     <button type="button" class="btn" id="btn-ext-to-session">
                       가정예배 모드로 구성
                     </button>
                   </div>
                 </div>
               </div>`
        }
      </div>

      <footer class="ext-viewer-dock">
        <button type="button" class="btn btn-sm ${state.companion.open && state.companion.mode === 'bible' ? 'btn-primary' : ''}" id="btn-dock-bible">
          ${icon('book', 14)} ${esc(bibleLabel)}
        </button>
        <button type="button" class="btn btn-sm ${state.companion.open && state.companion.mode === 'hymn' ? 'btn-primary' : ''}" id="btn-dock-hymn">
          ${icon('music', 14)} ${esc(hymnLabel)}
        </button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-dock-session">
          ${icon('scroll', 14)} 예배지 만들기
        </button>
      </footer>
    </div>
  `;
}

function renderCompanionBibleBody(ctx) {
  const { state } = ctx;
  const c = state.companion;
  const ch = getChapterData(c.chapterKey, state.customChapters);
  const book = getBook(ch.bookId);
  const unit = book.id === 'psa' ? '편' : '장';
  const prevKey = getAdjacentChapterKey(c.chapterKey, -1);
  const nextKey = getAdjacentChapterKey(c.chapterKey, 1);

  const hasRange = Boolean(c.verseStart);
  const filteredVerses =
    hasRange && !c.showFullChapter
      ? ch.verses.filter((v) => v.v >= c.verseStart && v.v <= (c.verseEnd || c.verseStart))
      : ch.verses;
  const rangeLabel = hasRange
    ? c.verseEnd && c.verseEnd !== c.verseStart
      ? `${c.verseStart}~${c.verseEnd}절`
      : `${c.verseStart}절`
    : '';

  return `
    <div class="stack-sm">
      <form id="companion-bible-jump" class="inline-row" style="gap:6px;">
        <input
          class="input"
          id="companion-bible-input"
          placeholder="구절 이동 (예: 요 1:1~14, 시 23)"
          autocomplete="off"
          style="flex:1;height:34px;font-size:13px;"
        />
        <button type="submit" class="btn btn-sm btn-primary">이동</button>
      </form>

      <div class="between" style="gap:8px;flex-wrap:wrap;">
        <div class="inline-row" style="gap:6px;">
          <strong style="font-size:14px;">${esc(book.name)} ${ch.chapter}${unit}</strong>
          ${rangeLabel ? `<span class="badge-subtle">${esc(rangeLabel)}</span>` : ''}
        </div>
        <div class="inline-row" style="gap:4px;">
          ${
            hasRange
              ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-comp-toggle-full">${c.showFullChapter ? '범위만' : '장 전체'}</button>`
              : ''
          }
          <button type="button" class="icon-btn" id="btn-comp-prev-ch" ${!prevKey ? 'disabled' : ''} aria-label="이전 장">${icon('chevronLeft', 15)}</button>
          <button type="button" class="icon-btn" id="btn-comp-next-ch" ${!nextKey ? 'disabled' : ''} aria-label="다음 장">${icon('chevronRight', 15)}</button>
        </div>
      </div>

      ${
        ch.loading
          ? `<div class="empty-state" style="padding:24px 0;">불러오는 중...</div>`
          : `<div class="companion-verses">
              ${filteredVerses
                .map((v) => {
                  const inRange = hasRange && v.v >= c.verseStart && v.v <= (c.verseEnd || c.verseStart);
                  return `<p class="scripture-font companion-verse ${inRange && c.showFullChapter ? 'in-range' : ''}"><span class="verse-num">${v.v}</span>${esc(v.ko)}</p>`;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}

function renderCompanionHymnBody(ctx) {
  const { state, cloud } = ctx;
  const c = state.companion;
  const entry = getHymnEntry(c.hymnNumber) || getHymnEntry(305);
  const linked = cloud.getHymnLink(entry.number);
  const video = resolveHymnVideo(entry, linked);
  const officialUrl = entry.officialVideoId
    ? buildYoutubeWatchUrl(entry.officialVideoId)
    : buildOfficialHymnChannelSearchUrl(entry);
  const hits = c.hymnQuery.trim() ? searchHymnCatalog(c.hymnQuery.trim(), { limit: 8 }) : [];

  return `
    <div class="stack-sm">
      <div class="search-field">
        <span class="search-icon">${icon('search', 14)}</span>
        <input
          class="input"
          id="companion-hymn-input"
          value="${esc(c.hymnQuery)}"
          placeholder="찬송가 장수 또는 제목 검색 (예: 305)"
          autocomplete="off"
          style="height:34px;font-size:13px;"
        />
      </div>

      <div id="companion-hymn-hits">
        ${
          hits.length
            ? `<div class="pill-row" style="gap:5px;">
                ${hits
                  .map(
                    (h) =>
                      `<button type="button" class="chip ${h.entry.number === entry.number ? 'active' : ''}" data-comp-hymn="${h.entry.number}">${h.entry.number}장 ${esc(h.entry.title.slice(0, 12))}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      </div>

      <div class="between" style="gap:8px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:14.5px;">${entry.number}장 ${esc(entry.title)}</strong>
          <div class="soft" style="font-size:12px;">${esc(entry.category)}${entry.oldNumber ? ` · 통일 ${entry.oldNumber}장` : ''}</div>
        </div>
        <div class="inline-row" style="gap:4px;">
          <a class="btn btn-sm btn-ghost" href="${esc(officialUrl)}" target="_blank" rel="noopener noreferrer">찬송가공회 ${icon('external', 12)}</a>
          <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'sheet_piano'))}" target="_blank" rel="noopener noreferrer">검색 ${icon('external', 12)}</a>
          ${cloud.isAdmin() ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-comp-hymn-link">${linked ? '수정' : '영상연결'}</button>` : ''}
        </div>
      </div>

      ${
        cloud.isAdmin() && c.showInlineLinkForm
          ? `<form id="comp-hymn-link-form" class="surface stack-sm" style="background:var(--surface-2);padding:12px;">
              <input class="input" id="comp-yt-url" placeholder="YouTube URL 또는 11자리 ID" value="${esc(linked ? `https://www.youtube.com/watch?v=${linked.youtubeId}` : '')}" required />
              <div class="inline-row" style="justify-content:flex-end;gap:6px;">
                <button type="button" class="btn btn-sm btn-ghost" id="btn-comp-yt-cancel">취소</button>
                <button type="submit" class="btn btn-sm btn-primary">저장</button>
              </div>
            </form>`
          : ''
      }

      ${
        video?.embedUrl
          ? `<div class="yt-embed-wrap">
              <iframe src="${esc(video.embedUrl)}" title="${esc(video.videoTitle || entry.number + '장 ' + entry.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
            </div>
            ${video.watchUrl ? `<div class="between"><span class="soft" style="font-size:11.5px;">${esc(video.channelName)}</span><a class="soft" style="font-size:11.5px;" href="${esc(video.watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube에서 열기</a></div>` : ''}`
          : `<p class="soft" style="font-size:12.5px;">연결된 YouTube 영상이 없습니다. 위 찬송가공회 버튼을 눌러 재생하거나${cloud.isAdmin() ? ' [영상연결]로 앱 내 영상을 등록하세요.' : ' 관리자에게 영상 연결을 요청해 주세요.'}</p>`
      }
    </div>
  `;
}

export function renderCompanionDrawer(ctx) {
  const { state } = ctx;
  if (!state.companion?.open) return '';

  return `
    <div class="companion-backdrop" id="companion-backdrop"></div>
    <aside class="companion-drawer" role="dialog" aria-label="빠른 성경 · 찬송">
      <div class="companion-head">
        <div class="segmented" role="tablist">
          <button type="button" class="${state.companion.mode === 'bible' ? 'active' : ''}" data-comp-mode="bible">성경</button>
          <button type="button" class="${state.companion.mode === 'hymn' ? 'active' : ''}" data-comp-mode="hymn">찬송</button>
        </div>
        <button type="button" class="icon-btn" id="btn-comp-close" aria-label="닫기">${icon('close', 16)}</button>
      </div>
      <div class="companion-body">
        ${state.companion.mode === 'bible' ? renderCompanionBibleBody(ctx) : renderCompanionHymnBody(ctx)}
      </div>
    </aside>
  `;
}

export function mountExternalViewer(ctx) {
  const { state } = ctx;
  if (!state.externalViewer?.open) return;
  const ev = state.externalViewer;

  const backBtn = document.getElementById('btn-ext-back');
  if (backBtn) backBtn.onclick = () => closeExternalViewer(ctx);

  const dockBible = document.getElementById('btn-dock-bible');
  if (dockBible) {
    dockBible.onclick = () => {
      if (state.companion.open && state.companion.mode === 'bible') closeCompanionDrawer(ctx);
      else openBibleCompanion(ctx, { ref: ev.scriptureRef });
    };
  }

  const dockHymn = document.getElementById('btn-dock-hymn');
  if (dockHymn) {
    dockHymn.onclick = () => {
      if (state.companion.open && state.companion.mode === 'hymn') closeCompanionDrawer(ctx);
      else openHymnCompanion(ctx, ev.hymnNumber || state.companion.hymnNumber);
    };
  }

  const toSessionHandler = () => {
    closeExternalViewer(ctx);
    ctx.openWorshipSessionDraft?.({
      title: ev.title,
      sourceUrl: ev.url,
      scriptureInput: ev.scriptureRef || '',
      hymnInput: ev.hymnNumber ? String(ev.hymnNumber) : ''
    });
  };
  const extToSession = document.getElementById('btn-ext-to-session');
  if (extToSession) extToSession.onclick = toSessionHandler;
  const dockSession = document.getElementById('btn-dock-session');
  if (dockSession) dockSession.onclick = toSessionHandler;
}

export function mountCompanionDrawer(ctx) {
  const { state, cloud, render } = ctx;
  if (!state.companion?.open) return;

  const closeFn = () => closeCompanionDrawer(ctx);
  const backdrop = document.getElementById('companion-backdrop');
  if (backdrop) backdrop.onclick = closeFn;
  const closeBtn = document.getElementById('btn-comp-close');
  if (closeBtn) closeBtn.onclick = closeFn;

  document.querySelectorAll('[data-comp-mode]').forEach((el) => {
    el.onclick = () => {
      state.companion.mode = el.dataset.compMode;
      render();
    };
  });

  // Bible mode bindings
  const jumpForm = document.getElementById('companion-bible-jump');
  if (jumpForm) {
    jumpForm.onsubmit = (e) => {
      e.preventDefault();
      const val = document.getElementById('companion-bible-input')?.value?.trim() || '';
      const parsed = parseScriptureRefRange(val);
      if (!parsed) return showToast('예: 요 1:1~14 또는 시 23 형식으로 입력해 주세요.');
      state.companion.chapterKey = parsed.chapterKey;
      state.companion.verseStart = parsed.verseStart;
      state.companion.verseEnd = parsed.verseEnd;
      state.companion.showFullChapter = !parsed.verseStart;
      render();
    };
  }
  const fullBtn = document.getElementById('btn-comp-toggle-full');
  if (fullBtn) fullBtn.onclick = () => { state.companion.showFullChapter = !state.companion.showFullChapter; render(); };

  const prevKey = getAdjacentChapterKey(state.companion.chapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.companion.chapterKey, 1);
  const prevBtn = document.getElementById('btn-comp-prev-ch');
  if (prevBtn) prevBtn.onclick = () => { if (prevKey) { state.companion.chapterKey = prevKey; state.companion.verseStart = null; state.companion.verseEnd = null; state.companion.showFullChapter = true; render(); } };
  const nextBtn = document.getElementById('btn-comp-next-ch');
  if (nextBtn) nextBtn.onclick = () => { if (nextKey) { state.companion.chapterKey = nextKey; state.companion.verseStart = null; state.companion.verseEnd = null; state.companion.showFullChapter = true; render(); } };

  // Hymn mode bindings
  const hymnInput = document.getElementById('companion-hymn-input');
  const bindHitButtons = () => {
    document.querySelectorAll('[data-comp-hymn]').forEach((el) => {
      el.onclick = () => {
        const n = parseInt(el.dataset.compHymn, 10);
        if (Number.isInteger(n)) {
          state.companion.hymnNumber = n;
          state.companion.showInlineLinkForm = false;
          render();
        }
      };
    });
  };
  bindHitButtons();
  if (hymnInput) {
    bindImeInput(hymnInput, (val) => {
      state.companion.hymnQuery = val;
      const hitsEl = document.getElementById('companion-hymn-hits');
      const hits = val.trim() ? searchHymnCatalog(val.trim(), { limit: 8 }) : [];
      if (hitsEl) {
        hitsEl.innerHTML = hits.length
          ? `<div class="pill-row" style="gap:5px;">${hits.map((h) => `<button type="button" class="chip ${h.entry.number === state.companion.hymnNumber ? 'active' : ''}" data-comp-hymn="${h.entry.number}">${h.entry.number}장 ${esc(h.entry.title.slice(0, 12))}</button>`).join('')}</div>`
          : '';
        bindHitButtons();
      }
    });
  }

  const linkToggle = document.getElementById('btn-comp-hymn-link');
  if (linkToggle) linkToggle.onclick = () => { state.companion.showInlineLinkForm = !state.companion.showInlineLinkForm; render(); };
  const linkCancel = document.getElementById('btn-comp-yt-cancel');
  if (linkCancel) linkCancel.onclick = () => { state.companion.showInlineLinkForm = false; render(); };

  const linkForm = document.getElementById('comp-hymn-link-form');
  if (linkForm) {
    linkForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!cloud.isAdmin()) return;
      const rawUrl = document.getElementById('comp-yt-url')?.value?.trim() || '';
      if (!extractYoutubeVideoId(rawUrl)) return showToast('올바른 YouTube URL 또는 ID를 입력해 주세요.');
      const entry = getHymnEntry(state.companion.hymnNumber);
      try {
        await cloud.saveHymnLink({
          hymnNumber: entry.number,
          youtubeUrlOrId: rawUrl,
          videoTitle: `${entry.number}장 ${entry.title}`,
          channelName: '(재)한국찬송가공회',
          licenseNote: '공식 YouTube 채널 임베드'
        });
        state.companion.showInlineLinkForm = false;
        showToast('찬송가 영상이 연결되었습니다.');
        render();
      } catch (err) {
        showToast(err?.message || '저장에 실패했습니다.');
      }
    };
  }
}
