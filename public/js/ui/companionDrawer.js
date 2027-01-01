/**
 * Global Quick Bible/Hymn Companion Drawer & In-App Split External Viewer
 *
 * - Companion Drawer: bottom sheet (mobile) / side panel (desktop) for instant
 *   Korean KRV scripture verse-range reading and official 645-hymn YouTube playback.
 *   Updates ONLY #companion-drawer-root + dock badges so the external viewer iframe
 *   NEVER reloads or loses scroll position when opening/closing/using the drawer.
 * - Split External Viewer:
 *   - Auto-extracts factual scripture/hymn references via /api/worship-orders/extract-refs
 *     so the Bible/Hymn buttons open directly to the worship passage & hymn(s).
 *   - Rewrites mobile-insecure hosts (e.g. www.pckworld.com -> https://m.pckworld.com)
 *     to prevent mobile mixed-content blank frames.
 */

import { getChapterData, getAdjacentChapterKey } from '../bibleLoader.js';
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
  getApiUrl,
  hasNativeSplitWebView,
  openNativeSplitWebView,
  updateNativeSplitWebViewBounds
} from '../runtime.js';
import { extractSafeHttpUrl, getBook } from '../state.js';
import { extractWorshipReferences, parseScriptureRefRange } from '../worshipLocalParser.js';
import { bindImeInput, esc, icon, showToast } from './dom.js';

let refsFetchSeq = 0;

export function isMobileViewport() {
  if (typeof window === 'undefined') return false;
  const narrow = typeof window.innerWidth === 'number' && window.innerWidth > 0 && window.innerWidth < 860;
  const mobileUa = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return narrow || mobileUa;
}

/**
 * Resolves the safest HTTPS iframe URL for the current viewport.
 * On mobile, www.pckworld.com responds with a meta-refresh to plain http://m.pckworld.com
 * which mobile browsers silently block as mixed content (blank iframe). Using
 * https://m.pckworld.com directly loads the HTTPS mobile article with zero blocking.
 */
export function resolveExternalIframeUrl(rawUrl, { isMobile = isMobileViewport() } = {}) {
  const safe = extractSafeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (isMobile && (host === 'www.pckworld.com' || host === 'pckworld.com')) {
      parsed.protocol = 'https:';
      parsed.hostname = 'm.pckworld.com';
      return parsed.href;
    }
    return parsed.href;
  } catch {
    return safe;
  }
}

let activeSplitState = null;
let resizeBound = false;

export function measureNativeSplitBounds(state) {
  const vh = typeof window !== 'undefined' ? window.innerHeight || 720 : 720;
  const doc = typeof document !== 'undefined' ? document : null;
  const headH = Math.ceil(doc?.querySelector?.('.ext-viewer-head')?.getBoundingClientRect?.().height || 56);
  const dockH = Math.ceil(doc?.querySelector?.('.ext-viewer-dock')?.getBoundingClientRect?.().height || 74);
  let bottomHeightPx = dockH;
  if (state?.companion?.open) {
    const drawerH = Math.ceil(doc?.querySelector?.('.companion-drawer')?.getBoundingClientRect?.().height || 0);
    bottomHeightPx = drawerH > 0 ? Math.max(dockH, drawerH) : Math.round(vh * 0.56);
  }
  const maxBottom = Math.max(dockH, Math.floor(vh - headH - 80));
  return {
    topOffsetPx: Math.max(44, headH),
    bottomHeightPx: Math.min(bottomHeightPx, maxBottom)
  };
}

export function syncNativeSplitBounds(state) {
  if (!state?.externalViewer?.open || !state?.externalViewer?.nativeActive) return;
  activeSplitState = state;
  if (!resizeBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    resizeBound = true;
    window.addEventListener('resize', () => {
      if (activeSplitState?.externalViewer?.open && activeSplitState?.externalViewer?.nativeActive) {
        scheduleNativeSplitBoundsSync(activeSplitState);
      }
    });
  }
  const bounds = measureNativeSplitBounds(state);
  updateNativeSplitWebViewBounds(bounds);
}

export function scheduleNativeSplitBoundsSync(state) {
  if (!state?.externalViewer?.open || !state?.externalViewer?.nativeActive) return;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => syncNativeSplitBounds(state));
  } else {
    syncNativeSplitBounds(state);
  }
}

function getDockLabels(ev) {
  const primaryRef = ev?.scriptures?.[0]?.label || ev?.scriptureRef || '';
  const parsedRef = primaryRef ? parseScriptureRefRange(primaryRef) : null;
  const bibleLabel = parsedRef ? parsedRef.label : '성경';
  const primaryHymn = ev?.hymns?.[0] || ev?.hymnNumber || null;
  const hymnLabel = primaryHymn ? `찬송 ${primaryHymn}장` : '찬송';
  return { bibleLabel, hymnLabel };
}

/**
 * Patches ONLY the external viewer dock button labels & active highlights
 * without touching the mounted <iframe> DOM node.
 */
export function syncExternalViewerDock(ctx) {
  const { state } = ctx;
  const ev = state.externalViewer;
  if (!ev?.open) return;
  const { bibleLabel, hymnLabel } = getDockLabels(ev);
  const dockBible = document.getElementById('btn-dock-bible');
  if (dockBible) {
    dockBible.classList.toggle('btn-primary', Boolean(state.companion.open && state.companion.mode === 'bible'));
    dockBible.innerHTML = `${icon('book', 17)}<span>${esc(bibleLabel)}</span>`;
  }
  const dockHymn = document.getElementById('btn-dock-hymn');
  if (dockHymn) {
    dockHymn.classList.toggle('btn-primary', Boolean(state.companion.open && state.companion.mode === 'hymn'));
    dockHymn.innerHTML = `${icon('music', 17)}<span>${esc(hymnLabel)}</span>`;
  }
}

/**
 * Re-renders ONLY #companion-drawer-root and syncs external viewer dock badges.
 * Never touches #app-root or #external-viewer-root's <iframe>.
 */
export function renderCompanionOnly(ctx) {
  const compRoot = document.getElementById('companion-drawer-root');
  if (compRoot) {
    compRoot.innerHTML = renderCompanionDrawer(ctx);
    mountCompanionDrawer(ctx);
  }
  syncExternalViewerDock(ctx);
  scheduleNativeSplitBoundsSync(ctx.state);
}

/**
 * Mounts or unmounts #external-viewer-root ONLY when open state or embed target changes.
 * Calling render() while the external viewer is open will NEVER reload the iframe.
 */
export function syncExternalViewerRoot(ctx) {
  const { state } = ctx;
  const extRoot = document.getElementById('external-viewer-root');
  if (!extRoot) return;
  const ev = state.externalViewer;
  if (!ev?.open) {
    if (extRoot.innerHTML) extRoot.innerHTML = '';
    delete extRoot.dataset.evKey;
    return;
  }
  const evKey = `${ev.embedUrl || ev.url}|${ev.nativeActive ? 1 : 0}|${ev.embeddable ? 1 : 0}`;
  if (extRoot.dataset.evKey === evKey && extRoot.firstElementChild) {
    syncExternalViewerDock(ctx);
    return;
  }
  extRoot.dataset.evKey = evKey;
  extRoot.innerHTML = renderExternalViewer(ctx);
  mountExternalViewer(ctx);
}

export function openBibleCompanion(ctx, { ref = '', chapterKey = '', verseStart = null, verseEnd = null, fromDock = false } = {}) {
  const { state, router } = ctx;
  const ev = state.externalViewer;
  const fallbackRef = !ref && !chapterKey && ev?.open ? (ev.scriptures?.[0]?.label || ev.scriptureRef || '') : '';
  const parsed = parseScriptureRefRange(ref || fallbackRef);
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
  state.companion.autoSyncAllowed = Boolean(fromDock && !parsed && ev?.open && ev?.refsLoading);
  if (!wasOpen) router?.pushOverlay?.('companion');
  syncNativeSplitBounds(state);
  renderCompanionOnly(ctx);
}

export function openHymnCompanion(ctx, hymnNumber = null, { fromDock = false } = {}) {
  const { state, router } = ctx;
  const ev = state.externalViewer;
  const resolvedNum = Number(hymnNumber) || (ev?.open ? (ev.hymns?.[0] || ev.hymnNumber) : null);
  const wasOpen = state.companion.open;
  state.companion.open = true;
  state.companion.mode = 'hymn';
  if (Number.isInteger(resolvedNum) && resolvedNum >= 1 && resolvedNum <= 645) {
    state.companion.hymnNumber = resolvedNum;
    state.companion.hymnQuery = '';
  }
  state.companion.showInlineLinkForm = false;
  state.companion.autoSyncAllowed = Boolean(fromDock && !resolvedNum && ev?.open && ev?.refsLoading);
  if (!wasOpen) router?.pushOverlay?.('companion');
  syncNativeSplitBounds(state);
  renderCompanionOnly(ctx);
}

export function closeCompanionDrawer(ctx) {
  const { state } = ctx;
  if (!state.companion.open) return;
  state.companion.open = false;
  state.companion.autoSyncAllowed = false;
  syncNativeSplitBounds(state);
  renderCompanionOnly(ctx);
}

async function fetchExternalWorshipRefs(ctx, targetUrl, seq) {
  const { state } = ctx;
  try {
    const res = await fetch(getApiUrl(`/api/worship-orders/extract-refs?url=${encodeURIComponent(targetUrl)}`), {
      cache: 'no-store'
    });
    if (!res.ok) return;
    const data = await res.json();
    if (seq !== refsFetchSeq) return;
    const ev = state.externalViewer;
    if (!ev?.open || ev.url !== targetUrl) return;

    const parsedScriptures = Array.isArray(data.scriptures) ? data.scriptures : [];
    const parsedHymns = Array.isArray(data.hymns)
      ? data.hymns.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 645)
      : [];

    if (parsedScriptures.length) {
      ev.scriptures = parsedScriptures;
      ev.scriptureRef = parsedScriptures[0].label;
    }
    if (parsedHymns.length) {
      ev.hymns = parsedHymns;
      ev.hymnNumber = parsedHymns[0];
    }
    ev.refsLoading = false;
    syncExternalViewerDock(ctx);

    // If user already opened the drawer before refs arrived, update drawer without touching iframe
    if (state.companion.open) {
      if (state.companion.autoSyncAllowed && state.companion.mode === 'bible' && parsedScriptures.length) {
        const s0 = parsedScriptures[0];
        state.companion.chapterKey = s0.chapterKey;
        state.companion.verseStart = s0.verseStart ?? null;
        state.companion.verseEnd = s0.verseEnd ?? s0.verseStart ?? null;
        state.companion.showFullChapter = !s0.verseStart;
        state.companion.autoSyncAllowed = false;
      } else if (state.companion.autoSyncAllowed && state.companion.mode === 'hymn' && parsedHymns.length) {
        state.companion.hymnNumber = parsedHymns[0];
        state.companion.hymnQuery = '';
        state.companion.autoSyncAllowed = false;
      }
      renderCompanionOnly(ctx);
    }
  } catch {
    if (seq === refsFetchSeq && state.externalViewer?.open && state.externalViewer.url === targetUrl) {
      state.externalViewer.refsLoading = false;
    }
  }
}

export async function openExternalViewer(ctx, item) {
  const { state, router } = ctx;
  const safeUrl = extractSafeHttpUrl(item?.url || item?.externalUrl);
  if (!safeUrl) return;

  const parsedUrl = new URL(safeUrl);
  const domain = String(item?.domain || parsedUrl.hostname.replace(/^www\./, '')).toLowerCase();
  const embeddable = item?.embeddable !== false;
  const embedUrl = resolveExternalIframeUrl(safeUrl);

  const titleDetected = extractWorshipReferences(item?.title || '');
  const initialScriptures = item?.scriptureRef
    ? [parseScriptureRefRange(item.scriptureRef), ...titleDetected.scriptures].filter(Boolean)
    : titleDetected.scriptures;
  const initialHymns = [
    ...(Number.isInteger(Number(item?.hymnNumber)) ? [Number(item.hymnNumber)] : []),
    ...titleDetected.hymns
  ].filter((n, idx, arr) => Number.isInteger(n) && n >= 1 && n <= 645 && arr.indexOf(n) === idx);

  state.companion.manualBible = false;
  state.companion.manualHymn = false;
  const willUseNative = hasNativeSplitWebView();
  state.externalViewer = {
    open: true,
    title: String(item?.title || domain),
    url: safeUrl,
    embedUrl,
    sourceName: String(item?.sourceName || domain),
    domain,
    embeddable,
    nativeActive: willUseNative,
    scriptureRef: initialScriptures[0]?.label || String(item?.scriptureRef || ''),
    hymnNumber: initialHymns[0] || null,
    scriptures: initialScriptures,
    hymns: initialHymns,
    refsLoading: true
  };
  router?.pushSubView?.('externalViewer');

  syncExternalViewerRoot(ctx);

  if (willUseNative) {
    const { topOffsetPx, bottomHeightPx } = measureNativeSplitBounds(state);
    const ok = await openNativeSplitWebView({
      url: embedUrl || safeUrl,
      title: state.externalViewer.title,
      topOffsetPx,
      bottomHeightPx
    });
    if (!ok) {
      state.externalViewer.nativeActive = false;
      syncExternalViewerRoot(ctx);
    } else {
      scheduleNativeSplitBoundsSync(state);
    }
  }

  const seq = ++refsFetchSeq;
  fetchExternalWorshipRefs(ctx, safeUrl, seq);
}

export function closeExternalViewer(ctx) {
  const { state } = ctx;
  if (!state.externalViewer.open) return;
  refsFetchSeq++;
  const wasNative = state.externalViewer.nativeActive;
  state.externalViewer.open = false;
  state.externalViewer.nativeActive = false;
  state.externalViewer.refsLoading = false;
  if (state.companion.open) {
    state.companion.open = false;
    state.companion.autoSyncAllowed = false;
    renderCompanionOnly(ctx);
  }
  if (wasNative) closeNativeSplitWebView();
  syncExternalViewerRoot(ctx);
}

export function renderExternalViewer(ctx) {
  const { state } = ctx;
  const ev = state.externalViewer;
  if (!ev?.open) return '';

  const { bibleLabel, hymnLabel } = getDockLabels(ev);
  const frameSrc = ev.embedUrl || ev.url;

  return `
    <div class="ext-viewer-overlay" role="dialog" aria-modal="true" aria-label="${esc(ev.title)}">
      <header class="ext-viewer-head">
        <button type="button" class="icon-btn" id="btn-ext-back" aria-label="뒤로">${icon('chevronLeft', 18)}</button>
        <div class="ext-viewer-titles">
          <div class="ext-viewer-title">${esc(ev.title)}</div>
          <div class="ext-viewer-sub">${esc(ev.sourceName)} · ${esc(ev.domain)}</div>
        </div>
        <div class="inline-row" style="gap:4px;flex-shrink:0;">
          <a class="btn btn-sm btn-ghost" href="${esc(frameSrc)}" target="_blank" rel="noopener noreferrer" title="새 탭에서 열기">
            원문 ${icon('external', 12)}
          </a>
        </div>
      </header>

      <div class="ext-viewer-body">
        ${
          ev.nativeActive
            ? `<div class="ext-viewer-native-placeholder"><span>네이티브 웹뷰로 열려 있습니다</span></div>`
            : ev.embeddable
            ? `<div class="ext-viewer-loading" id="ext-viewer-loading">
                 <span>원문 불러오는 중...</span>
                 <a class="btn btn-sm btn-ghost" href="${esc(frameSrc)}" target="_blank" rel="noopener noreferrer">화면이 안 보이면 새 탭으로 열기 ${icon('external', 12)}</a>
               </div>
               <iframe
                 class="ext-viewer-frame"
                 id="ext-viewer-iframe"
                 src="${esc(frameSrc)}"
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
        <button type="button" class="btn ext-viewer-dock-btn ext-dock-primary ${state.companion.open && state.companion.mode === 'bible' ? 'btn-primary' : ''}" id="btn-dock-bible">
          ${icon('book', 17)}<span>${esc(bibleLabel)}</span>
        </button>
        <button type="button" class="btn ext-viewer-dock-btn ext-dock-primary ${state.companion.open && state.companion.mode === 'hymn' ? 'btn-primary' : ''}" id="btn-dock-hymn">
          ${icon('music', 17)}<span>${esc(hymnLabel)}</span>
        </button>
        <button type="button" class="btn btn-ghost ext-viewer-dock-btn ext-dock-secondary" id="btn-dock-session" title="가정예배 진행 모드로 만들기">
          ${icon('scroll', 16)}<span>예배지</span>
        </button>
      </footer>
    </div>
  `;
}

function renderCompanionBibleBody(ctx) {
  const { state } = ctx;
  const c = state.companion;
  const ev = state.externalViewer;
  const detectedRefs = ev?.open && Array.isArray(ev.scriptures) ? ev.scriptures : [];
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
      <form id="companion-bible-jump" class="inline-row" style="gap:6px;min-width:0;">
        <input
          class="input"
          id="companion-bible-input"
          placeholder="구절 이동 (예: 요 1:1~14, 시 23)"
          autocomplete="off"
          style="flex:1;min-width:0;height:34px;font-size:13px;"
        />
        <button type="submit" class="btn btn-sm btn-primary" style="flex-shrink:0;">이동</button>
      </form>

      ${
        detectedRefs.length
          ? `<div class="pill-row" style="gap:5px;">
              ${detectedRefs
                .map((s) => {
                  const isAct = s.chapterKey === c.chapterKey && (s.verseStart || null) === (c.verseStart || null);
                  return `<button type="button" class="chip ${isAct ? 'active' : ''}" data-comp-ref="${esc(s.label)}">${esc(s.label)}</button>`;
                })
                .join('')}
            </div>`
          : ''
      }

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
  const ev = state.externalViewer;
  const detectedHymns = ev?.open && Array.isArray(ev.hymns) ? ev.hymns : [];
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
            : detectedHymns.length
            ? `<div class="pill-row" style="gap:5px;">
                ${detectedHymns
                  .map((num) => {
                    const he = getHymnEntry(num);
                    return `<button type="button" class="chip ${num === entry.number ? 'active' : ''}" data-comp-hymn="${num}">${num}장${he ? ` ${esc(he.title.slice(0, 10))}` : ''}</button>`;
                  })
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
  const isNativeSplit = Boolean(state.externalViewer?.open && state.externalViewer?.nativeActive);

  return `
    <div class="companion-backdrop ${isNativeSplit ? 'native-split' : ''}" id="companion-backdrop"></div>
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

  const iframe = document.getElementById('ext-viewer-iframe');
  const loadingEl = document.getElementById('ext-viewer-loading');
  if (iframe && loadingEl) {
    const hideLoading = () => {
      loadingEl.style.display = 'none';
    };
    iframe.addEventListener('load', hideLoading);
    setTimeout(hideLoading, 2500);
  }

  const backBtn = document.getElementById('btn-ext-back');
  if (backBtn) backBtn.onclick = () => closeExternalViewer(ctx);

  const dockBible = document.getElementById('btn-dock-bible');
  if (dockBible) {
    dockBible.onclick = () => {
      const ev = state.externalViewer;
      if (state.companion.open && state.companion.mode === 'bible') closeCompanionDrawer(ctx);
      else openBibleCompanion(ctx, { ref: ev.scriptures?.[0]?.label || ev.scriptureRef || '', fromDock: true });
    };
  }

  const dockHymn = document.getElementById('btn-dock-hymn');
  if (dockHymn) {
    dockHymn.onclick = () => {
      const ev = state.externalViewer;
      if (state.companion.open && state.companion.mode === 'hymn') closeCompanionDrawer(ctx);
      else openHymnCompanion(ctx, ev.hymns?.[0] || ev.hymnNumber || null, { fromDock: true });
    };
  }

  const toSessionHandler = () => {
    const ev = { ...state.externalViewer };
    const scripturesStr = Array.isArray(ev.scriptures) && ev.scriptures.length
      ? ev.scriptures.map((s) => s.label).join(', ')
      : ev.scriptureRef || '';
    const hymnsStr = Array.isArray(ev.hymns) && ev.hymns.length
      ? ev.hymns.join(', ')
      : ev.hymnNumber ? String(ev.hymnNumber) : '';
    closeExternalViewer(ctx);
    ctx.openWorshipSessionDraft?.({
      title: ev.title,
      sourceUrl: ev.url,
      scriptureInput: scripturesStr,
      hymnInput: hymnsStr
    });
  };
  const extToSession = document.getElementById('btn-ext-to-session');
  if (extToSession) extToSession.onclick = toSessionHandler;
  const dockSession = document.getElementById('btn-dock-session');
  if (dockSession) dockSession.onclick = toSessionHandler;
}

export function mountCompanionDrawer(ctx) {
  const { state, cloud } = ctx;
  if (!state.companion?.open) return;

  const closeFn = () => closeCompanionDrawer(ctx);
  const backdrop = document.getElementById('companion-backdrop');
  if (backdrop) backdrop.onclick = closeFn;
  const closeBtn = document.getElementById('btn-comp-close');
  if (closeBtn) closeBtn.onclick = closeFn;

  document.querySelectorAll('[data-comp-mode]').forEach((el) => {
    el.onclick = () => {
      const nextMode = el.dataset.compMode;
      if (nextMode === 'bible' && state.externalViewer?.open && !state.companion.manualBible) {
        const ref = state.externalViewer.scriptures?.[0]?.label || state.externalViewer.scriptureRef;
        if (ref) return openBibleCompanion(ctx, { ref, fromDock: true });
      }
      if (nextMode === 'hymn' && state.externalViewer?.open && !state.companion.manualHymn) {
        const num = state.externalViewer.hymns?.[0] || state.externalViewer.hymnNumber;
        if (num && !state.companion.hymnQuery) return openHymnCompanion(ctx, num, { fromDock: true });
      }
      state.companion.mode = nextMode;
      renderCompanionOnly(ctx);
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
      state.companion.autoSyncAllowed = false;
      state.companion.manualBible = true;
      renderCompanionOnly(ctx);
    };
  }
  document.querySelectorAll('[data-comp-ref]').forEach((el) => {
    el.onclick = () => {
      const parsed = parseScriptureRefRange(el.dataset.compRef);
      if (!parsed) return;
      state.companion.chapterKey = parsed.chapterKey;
      state.companion.verseStart = parsed.verseStart;
      state.companion.verseEnd = parsed.verseEnd;
      state.companion.showFullChapter = !parsed.verseStart;
      state.companion.autoSyncAllowed = false;
      state.companion.manualBible = true;
      renderCompanionOnly(ctx);
    };
  });

  const fullBtn = document.getElementById('btn-comp-toggle-full');
  if (fullBtn) fullBtn.onclick = () => { state.companion.showFullChapter = !state.companion.showFullChapter; renderCompanionOnly(ctx); };

  const prevKey = getAdjacentChapterKey(state.companion.chapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.companion.chapterKey, 1);
  const prevBtn = document.getElementById('btn-comp-prev-ch');
  if (prevBtn) prevBtn.onclick = () => { if (prevKey) { state.companion.chapterKey = prevKey; state.companion.verseStart = null; state.companion.verseEnd = null; state.companion.showFullChapter = true; state.companion.autoSyncAllowed = false; state.companion.manualBible = true; renderCompanionOnly(ctx); } };
  const nextBtn = document.getElementById('btn-comp-next-ch');
  if (nextBtn) nextBtn.onclick = () => { if (nextKey) { state.companion.chapterKey = nextKey; state.companion.verseStart = null; state.companion.verseEnd = null; state.companion.showFullChapter = true; state.companion.autoSyncAllowed = false; state.companion.manualBible = true; renderCompanionOnly(ctx); } };

  // Hymn mode bindings
  const hymnInput = document.getElementById('companion-hymn-input');
  const bindHitButtons = () => {
    document.querySelectorAll('[data-comp-hymn]').forEach((el) => {
      el.onclick = () => {
        const n = parseInt(el.dataset.compHymn, 10);
        if (Number.isInteger(n)) {
          state.companion.hymnNumber = n;
          state.companion.showInlineLinkForm = false;
          state.companion.autoSyncAllowed = false;
          state.companion.manualHymn = true;
          renderCompanionOnly(ctx);
        }
      };
    });
  };
  bindHitButtons();
  if (hymnInput) {
    bindImeInput(hymnInput, (val) => {
      state.companion.hymnQuery = val;
      state.companion.autoSyncAllowed = false;
      state.companion.manualHymn = true;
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
  if (linkToggle) linkToggle.onclick = () => { state.companion.showInlineLinkForm = !state.companion.showInlineLinkForm; renderCompanionOnly(ctx); };
  const linkCancel = document.getElementById('btn-comp-yt-cancel');
  if (linkCancel) linkCancel.onclick = () => { state.companion.showInlineLinkForm = false; renderCompanionOnly(ctx); };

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
        renderCompanionOnly(ctx);
      } catch (err) {
        showToast(err?.message || '저장에 실패했습니다.');
      }
    };
  }
}
