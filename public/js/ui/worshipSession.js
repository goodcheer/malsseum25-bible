/**
 * Dedicated Single-Screen Family Worship Session Mode + Family Sharing
 *
 * Renders a vertical worship flow with inline Korean KRV scripture ranges,
 * inline YouTube hymn players/links, pasted sermon/prayer notes, and optional
 * external order links — shared across approved family members via Firestore.
 */

import { getChapterData } from '../bibleLoader.js';
import {
  buildOfficialHymnChannelSearchUrl,
  buildYoutubeSearchUrl,
  buildYoutubeWatchUrl,
  extractYoutubeVideoId,
  getHymnEntry,
  resolveHymnVideo
} from '../hymnCatalog.js';
import { extractSafeHttpUrl, getBook } from '../state.js';
import {
  extractWorshipReferences,
  parseHymnListInput,
  parseScriptureListInput,
  parseScriptureRefRange
} from '../worshipLocalParser.js';
import { esc, icon, showToast } from './dom.js';

function todayIsoKst() {
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function openWorshipSessionDraft(ctx, seed = {}) {
  const { state, router, render } = ctx;
  state.tab = 'worship';
  state.worshipSession = {
    open: true,
    editing: true,
    activeId: seed.id || null,
    draft: {
      id: seed.id || null,
      title: seed.title || '',
      worshipDate: seed.worshipDate || todayIsoKst(),
      scriptureInput: seed.scriptureInput ?? (Array.isArray(seed.scriptures) ? seed.scriptures.join(', ') : ''),
      hymnInput: seed.hymnInput ?? (Array.isArray(seed.hymns) ? seed.hymns.join(', ') : ''),
      sourceUrl: seed.sourceUrl || '',
      messageBody: seed.messageBody || ''
    },
    expandedChapters: {}
  };
  router?.pushSubView?.('worshipSession');
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function openWorshipSessionView(ctx, session) {
  const { state, router, render } = ctx;
  if (!session) return;
  state.tab = 'worship';
  state.worshipSession = {
    open: true,
    editing: false,
    activeId: session.id || null,
    draft: session,
    expandedChapters: {}
  };
  router?.pushSubView?.('worshipSession');
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderInlineHymnCard(ctx, hymnNumber, slotLabel, idx) {
  const { cloud } = ctx;
  const entry = getHymnEntry(hymnNumber);
  if (!entry) return '';
  const linked = cloud.getHymnLink(entry.number);
  const video = resolveHymnVideo(entry, linked);
  const officialUrl = entry.officialVideoId
    ? buildYoutubeWatchUrl(entry.officialVideoId)
    : buildOfficialHymnChannelSearchUrl(entry);

  return `
    <section class="sheet-paper stack-sm ws-block">
      <div class="between" style="gap:8px;flex-wrap:wrap;">
        <div>
          <span class="badge-subtle">${esc(slotLabel)}</span>
          <h2 class="ws-section-title" style="margin-top:4px;">새찬송가 ${entry.number}장 · ${esc(entry.title)}</h2>
        </div>
        <div class="inline-row" style="gap:4px;">
          <a class="btn btn-sm btn-ghost" href="${esc(officialUrl)}" target="_blank" rel="noopener noreferrer">찬송가공회 ${icon('external', 12)}</a>
          <a class="btn btn-sm btn-ghost" href="${esc(buildYoutubeSearchUrl(entry, 'sheet_piano'))}" target="_blank" rel="noopener noreferrer">검색 ${icon('external', 12)}</a>
          ${cloud.isAdmin() ? `<button type="button" class="btn btn-sm btn-ghost" data-ws-hymn-link="${entry.number}" data-ws-hymn-idx="${idx}">${linked ? '영상수정' : '영상연결'}</button>` : ''}
        </div>
      </div>

      ${
        cloud.isAdmin() && ctx.state.worshipSession.linkingHymnIdx === idx
          ? `<form class="surface stack-sm" data-ws-hymn-form="${entry.number}" style="background:var(--surface-2);padding:12px;">
              <input class="input" name="ytUrl" placeholder="YouTube URL 또는 11자리 ID" value="${esc(linked ? `https://www.youtube.com/watch?v=${linked.youtubeId}` : '')}" required />
              <div class="inline-row" style="justify-content:flex-end;gap:6px;">
                <button type="button" class="btn btn-sm btn-ghost" data-ws-hymn-cancel>취소</button>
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
            <div class="between"><span class="soft" style="font-size:11.5px;">${esc(video.channelName)}</span>${video.watchUrl ? `<a class="soft" style="font-size:11.5px;" href="${esc(video.watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube에서 열기</a>` : ''}</div>`
          : `<p class="soft" style="font-size:12.5px;">연결된 앱 내 영상이 없습니다. 위 찬송가공회 버튼을 눌러 반주를 재생하세요.</p>`
      }
    </section>
  `;
}

function renderInlineScriptureCard(ctx, refLabel, idx) {
  const { state } = ctx;
  const parsed = parseScriptureRefRange(refLabel);
  if (!parsed) {
    return `
      <section class="sheet-paper stack-sm ws-block">
        <span class="badge-subtle">성경봉독</span>
        <h2 class="ws-section-title">${esc(refLabel)}</h2>
        <p class="soft" style="font-size:13px;">구절 형식을 인식하지 못했습니다. 우측 성경 드로어에서 직접 찾아주세요.</p>
      </section>
    `;
  }

  const ch = getChapterData(parsed.chapterKey, state.customChapters);
  const book = getBook(ch.bookId);
  const expanded = Boolean(state.worshipSession.expandedChapters?.[idx]);
  const hasRange = Boolean(parsed.verseStart);
  const verses =
    hasRange && !expanded
      ? ch.verses.filter((v) => v.v >= parsed.verseStart && v.v <= (parsed.verseEnd || parsed.verseStart))
      : ch.verses;

  return `
    <section class="sheet-paper stack-sm ws-block">
      <div class="between" style="gap:8px;flex-wrap:wrap;">
        <div>
          <span class="badge-subtle">성경봉독</span>
          <h2 class="ws-section-title" style="margin-top:4px;">${esc(parsed.label)}</h2>
        </div>
        <div class="inline-row" style="gap:4px;">
          ${
            hasRange
              ? `<button type="button" class="btn btn-sm btn-ghost" data-ws-expand-ch="${idx}">${expanded ? '지정 절만' : `${book.name} ${ch.chapter}장 전체`}</button>`
              : ''
          }
        </div>
      </div>

      ${
        ch.loading
          ? `<div class="soft" style="font-size:13px;">성경 본문을 불러오는 중...</div>`
          : `<div class="ws-verses">
              ${verses
                .map(
                  (v) =>
                    `<p class="scripture-font ws-verse"><span class="verse-num">${v.v}</span>${esc(v.ko)}</p>`
                )
                .join('')}
            </div>`
      }
    </section>
  `;
}

export function renderFamilySessionsStrip(ctx) {
  const { cloud } = ctx;
  const sessions = cloud.listFamilySessions();

  return `
    <section class="surface stack-sm">
      <div class="between" style="gap:8px;">
        <div class="inline-row" style="gap:6px;">
          <strong style="font-size:14px;">가족 공유 가정예배</strong>
          ${sessions.length ? `<span class="soft" style="font-size:12px;">${sessions.length}</span>` : ''}
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="btn-ws-create">+ 예배지 만들기</button>
      </div>
      ${
        sessions.length === 0
          ? `<p class="soft" style="font-size:12.5px;">예배지(성경·찬송·말씀)를 만들어 두면 가족 모두가 각자 폰에서 한 화면으로 함께 예배할 수 있습니다.</p>`
          : `<div class="list-stack">
              ${sessions
                .slice(0, 8)
                .map((s) => {
                  const meta = [
                    s.worshipDate,
                    s.authorName,
                    s.scriptures?.length ? s.scriptures[0] : '',
                    s.hymns?.length ? `찬송 ${s.hymns.join(', ')}장` : ''
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return `
                    <button type="button" class="list-row" data-ws-open="${esc(s.id)}">
                      <div class="list-row-main">
                        <div class="list-row-title">${esc(s.title)}</div>
                        <div class="list-row-meta">${esc(meta)}</div>
                      </div>
                      <span class="soft" style="font-size:12px;flex-shrink:0;">예배 시작 →</span>
                    </button>`;
                })
                .join('')}
            </div>`
      }
    </section>
  `;
}

function renderSessionEditor(ctx) {
  const { state } = ctx;
  const d = state.worshipSession.draft || {};
  const isEdit = Boolean(d.id);

  return `
    <div class="reading-col stack-md">
      <div class="toolbar">
        <div class="inline-row" style="gap:6px;">
          <button type="button" class="icon-btn" id="btn-ws-back" aria-label="뒤로">${icon('chevronLeft', 18)}</button>
          <h1 style="font-size:17px;font-weight:600;">${isEdit ? '가정예배 수정' : '가정예배 만들기'}</h1>
        </div>
      </div>

      <form id="ws-editor-form" class="surface stack-md">
        <div class="meta-grid">
          <div class="field">
            <label for="ws-title">예배 제목</label>
            <input class="input" id="ws-title" maxlength="140" required value="${esc(d.title || '')}" placeholder="예: 2027년 신년 가정예배" />
          </div>
          <div class="field">
            <label for="ws-date">예배 날짜</label>
            <input class="input" id="ws-date" type="date" value="${esc(d.worshipDate || todayIsoKst())}" />
          </div>
        </div>

        <div class="field">
          <label for="ws-body">말씀 · 기도문 · 순서지 붙여넣기 (선택)</label>
          <textarea class="textarea" id="ws-body" rows="6" maxlength="12000" placeholder="외부 교회 순서지 텍스트를 붙여넣으면 성경 구절과 찬송가 번호를 자동으로 인식합니다.">${esc(d.messageBody || '')}</textarea>
          <div class="between" style="margin-top:4px;">
            <span class="soft" style="font-size:11.5px;">붙여넣은 텍스트는 기기/가족 예배지 안에서만 사용됩니다.</span>
            <button type="button" class="btn btn-sm btn-ghost" id="btn-ws-detect">구절·찬송 자동 추출</button>
          </div>
        </div>

        <div class="meta-grid">
          <div class="field">
            <label for="ws-scriptures">성경 본문 (쉼표 구분)</label>
            <input class="input" id="ws-scriptures" value="${esc(d.scriptureInput || '')}" placeholder="예: 시 23:1~6, 요 1:1~14" />
          </div>
          <div class="field">
            <label for="ws-hymns">찬송가 장수 (쉼표 구분)</label>
            <input class="input" id="ws-hymns" value="${esc(d.hymnInput || '')}" placeholder="예: 305, 559" />
          </div>
        </div>

        <div class="field">
          <label for="ws-url">참고 원문 링크 (선택)</label>
          <input class="input" id="ws-url" type="url" maxlength="500" value="${esc(d.sourceUrl || '')}" placeholder="https://..." />
        </div>

        <div class="inline-row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost" id="btn-ws-local-run">저장 없이 바로 진행</button>
          <button type="submit" class="btn btn-primary">가족과 공유 저장</button>
        </div>
      </form>
    </div>
  `;
}

export function renderWorshipSession(ctx) {
  const { state, cloud } = ctx;
  const ws = state.worshipSession;
  if (!ws?.open) return '';
  if (ws.editing) return renderSessionEditor(ctx);

  const session = (ws.activeId ? cloud.getFamilySession(ws.activeId) : null) || ws.draft;
  if (!session) {
    ws.open = false;
    return '';
  }

  const canManage = Boolean(session.id && cloud.canEditFamilySession(session));
  const hymns = Array.isArray(session.hymns) ? session.hymns : [];
  const scriptures = Array.isArray(session.scriptures) ? session.scriptures : [];
  const openingHymn = hymns.length > 0 ? hymns[0] : null;
  const closingHymns = hymns.length > 1 ? hymns.slice(1) : [];
  const safeUrl = extractSafeHttpUrl(session.sourceUrl || '');
  const meta = [session.worshipDate, session.authorName].filter(Boolean).join(' · ');

  return `
    <div class="reading-col stack-md">
      <div class="toolbar">
        <div class="inline-row" style="gap:6px;min-width:0;">
          <button type="button" class="icon-btn" id="btn-ws-back" aria-label="목록으로">${icon('chevronLeft', 18)}</button>
          <div style="min-width:0;">
            <h1 style="font-size:17px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(session.title)}</h1>
            ${meta ? `<div class="soft" style="font-size:12px;">${esc(meta)}</div>` : ''}
          </div>
        </div>
        <div class="inline-row" style="gap:4px;flex-shrink:0;">
          ${canManage ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-ws-edit">수정</button>` : ''}
          ${canManage ? `<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-ws-delete">삭제</button>` : ''}
        </div>
      </div>

      ${openingHymn ? renderInlineHymnCard(ctx, openingHymn, '시작 찬송', 0) : ''}

      ${scriptures.map((ref, idx) => renderInlineScriptureCard(ctx, ref, idx)).join('')}

      ${
        session.messageBody || safeUrl
          ? `<section class="sheet-paper stack-sm ws-block">
              <div class="between" style="gap:8px;flex-wrap:wrap;">
                <span class="badge-subtle">말씀 · 기도</span>
                ${
                  safeUrl
                    ? `<div class="inline-row" style="gap:4px;">
                        <button type="button" class="btn btn-sm btn-ghost" id="btn-ws-open-split">분할 뷰어</button>
                        <a class="btn btn-sm btn-ghost" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">원문 ${icon('external', 12)}</a>
                      </div>`
                    : ''
                }
              </div>
              ${
                session.messageBody
                  ? `<div class="scripture-font ws-message-body">${esc(session.messageBody)}</div>`
                  : `<p class="soft" style="font-size:13px;">위 분할 뷰어 또는 원문 링크로 설교·기도문을 보며 예배를 진행하세요.</p>`
              }
            </section>`
          : ''
      }

      ${closingHymns.map((num, i) => renderInlineHymnCard(ctx, num, closingHymns.length === 1 ? '결단 찬송' : `찬송 ${i + 2}`, i + 1)).join('')}

      <div class="inline-row" style="justify-content:center;gap:8px;padding:6px 0;">
        <button type="button" class="btn btn-sm" id="btn-ws-quick-bible">${icon('book', 14)} 다른 성경 찾기</button>
        <button type="button" class="btn btn-sm" id="btn-ws-quick-hymn">${icon('music', 14)} 다른 찬송 찾기</button>
      </div>
    </div>
  `;
}

export function mountFamilySessionsStrip(ctx) {
  const { cloud } = ctx;
  const createBtn = document.getElementById('btn-ws-create');
  if (createBtn) createBtn.onclick = () => openWorshipSessionDraft(ctx);

  document.querySelectorAll('[data-ws-open]').forEach((el) => {
    el.onclick = () => {
      const session = cloud.getFamilySession(el.dataset.wsOpen);
      if (session) openWorshipSessionView(ctx, session);
    };
  });
}

export function mountWorshipSession(ctx) {
  const { state, cloud, render } = ctx;
  const ws = state.worshipSession;
  if (!ws?.open) return;

  const backBtn = document.getElementById('btn-ws-back');
  if (backBtn) {
    backBtn.onclick = () => {
      if (ws.editing && ws.activeId) {
        ws.editing = false;
        render();
      } else {
        ws.open = false;
        render();
      }
    };
  }

  if (ws.editing) {
    const readForm = () => {
      const title = document.getElementById('ws-title')?.value?.trim() || '';
      const worshipDate = document.getElementById('ws-date')?.value?.trim() || todayIsoKst();
      const messageBody = document.getElementById('ws-body')?.value?.trim() || '';
      const scriptureInput = document.getElementById('ws-scriptures')?.value?.trim() || '';
      const hymnInput = document.getElementById('ws-hymns')?.value?.trim() || '';
      const sourceUrl = document.getElementById('ws-url')?.value?.trim() || '';
      const detected = extractWorshipReferences(messageBody);
      const scriptures = scriptureInput
        ? parseScriptureListInput(scriptureInput)
        : detected.scriptures.map((s) => s.label).slice(0, 5);
      const hymns = hymnInput ? parseHymnListInput(hymnInput) : detected.hymns.slice(0, 6);
      return { title, worshipDate, messageBody, scriptures, hymns, sourceUrl };
    };

    const detectBtn = document.getElementById('btn-ws-detect');
    if (detectBtn) {
      detectBtn.onclick = () => {
        const body = document.getElementById('ws-body')?.value || '';
        const { scriptures, hymns } = extractWorshipReferences(body);
        const sIn = document.getElementById('ws-scriptures');
        const hIn = document.getElementById('ws-hymns');
        if (sIn && scriptures.length) sIn.value = scriptures.map((s) => s.label).join(', ');
        if (hIn && hymns.length) hIn.value = hymns.join(', ');
        if (!scriptures.length && !hymns.length) showToast('인식된 성경 구절이나 찬송가 번호가 없습니다.');
        else showToast(`성경 ${scriptures.length}건 · 찬송 ${hymns.length}건 인식됨`);
      };
    }

    const localRunBtn = document.getElementById('btn-ws-local-run');
    if (localRunBtn) {
      localRunBtn.onclick = () => {
        const data = readForm();
        if (!data.title) return showToast('예배 제목을 입력해 주세요.');
        ws.draft = { ...data, id: null, authorName: cloud.user?.displayName || '내 기기' };
        ws.activeId = null;
        ws.editing = false;
        render();
      };
    }

    const form = document.getElementById('ws-editor-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const data = readForm();
        if (!data.title) return showToast('예배 제목을 입력해 주세요.');
        if (data.sourceUrl && !extractSafeHttpUrl(data.sourceUrl)) {
          return showToast('참고 링크는 http:// 또는 https:// 주소여야 합니다.');
        }
        try {
          const saved = await cloud.saveFamilySession({ id: ws.activeId, ...data });
          ws.activeId = saved.id;
          ws.draft = saved;
          ws.editing = false;
          showToast('가족과 공유 저장되었습니다.');
          render();
        } catch (err) {
          showToast(err?.message || '저장에 실패했습니다.');
        }
      };
    }
    return;
  }

  // View mode bindings
  const session = (ws.activeId ? cloud.getFamilySession(ws.activeId) : null) || ws.draft;
  if (!session) return;

  const editBtn = document.getElementById('btn-ws-edit');
  if (editBtn) editBtn.onclick = () => openWorshipSessionDraft(ctx, session);

  const deleteBtn = document.getElementById('btn-ws-delete');
  if (deleteBtn) {
    deleteBtn.onclick = async () => {
      if (!session.id) return;
      if (!window.confirm('이 가족 공유 가정예배를 삭제할까요?')) return;
      try {
        await cloud.deleteFamilySession(session.id);
        ws.open = false;
        ws.activeId = null;
        showToast('삭제되었습니다.');
        render();
      } catch (err) {
        showToast(err?.message || '삭제에 실패했습니다.');
      }
    };
  }

  document.querySelectorAll('[data-ws-expand-ch]').forEach((el) => {
    el.onclick = () => {
      const idx = el.dataset.wsExpandCh;
      ws.expandedChapters = { ...(ws.expandedChapters || {}), [idx]: !ws.expandedChapters?.[idx] };
      render();
    };
  });

  document.querySelectorAll('[data-ws-hymn-link]').forEach((el) => {
    el.onclick = () => {
      const idx = parseInt(el.dataset.wsHymnIdx, 10);
      ws.linkingHymnIdx = ws.linkingHymnIdx === idx ? null : idx;
      render();
    };
  });

  document.querySelectorAll('[data-ws-hymn-cancel]').forEach((el) => {
    el.onclick = () => { ws.linkingHymnIdx = null; render(); };
  });

  document.querySelectorAll('[data-ws-hymn-form]').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!cloud.isAdmin()) return;
      const hymnNumber = parseInt(form.dataset.wsHymnForm, 10);
      const rawUrl = form.querySelector('input[name="ytUrl"]')?.value?.trim() || '';
      if (!extractYoutubeVideoId(rawUrl)) return showToast('YouTube URL 또는 ID를 확인해 주세요.');
      const entry = getHymnEntry(hymnNumber);
      try {
        await cloud.saveHymnLink({
          hymnNumber,
          youtubeUrlOrId: rawUrl,
          videoTitle: `${entry.number}장 ${entry.title}`,
          channelName: '(재)한국찬송가공회',
          licenseNote: '공식 YouTube 채널 임베드'
        });
        ws.linkingHymnIdx = null;
        showToast('영상이 연결되었습니다.');
        render();
      } catch (err) {
        showToast(err?.message || '저장에 실패했습니다.');
      }
    };
  });

  const openSplitBtn = document.getElementById('btn-ws-open-split');
  if (openSplitBtn && session.sourceUrl) {
    openSplitBtn.onclick = () => {
      ctx.openExternalViewer?.({
        url: session.sourceUrl,
        title: session.title,
        scriptureRef: session.scriptures?.[0] || '',
        hymnNumber: session.hymns?.[0] || null
      });
    };
  }

  const quickBibleBtn = document.getElementById('btn-ws-quick-bible');
  if (quickBibleBtn) quickBibleBtn.onclick = () => ctx.openBibleCompanion?.();
  const quickHymnBtn = document.getElementById('btn-ws-quick-hymn');
  if (quickHymnBtn) quickHymnBtn.onclick = () => ctx.openHymnCompanion?.();
}
