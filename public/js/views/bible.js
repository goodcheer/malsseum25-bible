/**
 * Bible Reader View — Calm Reading Column, 2-Column Picker & Sticky Verse Bar
 */

import { BIBLE_BOOKS } from '../data.js';
import {
  ensureKjvLoaded,
  getAdjacentChapterKey,
  getChapterData,
  isKjvLoaded,
  parseChapterKey
} from '../bibleLoader.js';
import { HIGHLIGHT_COLORS } from '../cloudStore.js';
import { getBook } from '../state.js';
import { esc, icon, showToast } from '../ui/dom.js';

function renderPicker(state, pickerBook) {
  const books = BIBLE_BOOKS.filter((b) => {
    if (state.bookTestamentFilter === 'OT') return b.testament === 'OT';
    if (state.bookTestamentFilter === 'NT') return b.testament === 'NT';
    return true;
  });

  return `
    <div class="surface no-print">
      <div class="toolbar">
        <div class="segmented" role="tablist">
          ${[
            ['ALL', '전체'],
            ['OT', '구약'],
            ['NT', '신약']
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" class="${state.bookTestamentFilter === id ? 'active' : ''}" data-testament="${id}">${lbl}</button>`
            )
            .join('')}
        </div>
        <div class="inline-row">
          <label class="btn btn-sm btn-ghost" style="cursor:pointer;" title="성경 JSON 가져오기">
            ${icon('upload', 14)} JSON
            <input type="file" id="input-import-bible" accept=".json" hidden />
          </label>
          <button class="icon-btn" id="btn-close-picker" type="button" aria-label="닫기">${icon('close', 15)}</button>
        </div>
      </div>

      <div class="picker-grid">
        <div class="picker-books">
          ${books
            .map(
              (b) => `
              <button type="button" class="picker-book-btn ${b.id === pickerBook.id ? 'active' : ''}" data-book-id="${b.id}">
                <span>${esc(b.name)}</span>
                <span class="soft" style="font-size:11px;">${b.chapters}</span>
              </button>`
            )
            .join('')}
        </div>
        <div class="picker-chapters">
          ${Array.from({ length: pickerBook.chapters }, (_, i) => {
            const cNum = i + 1;
            const cKey = `${pickerBook.id}:${cNum}`;
            return `<button type="button" class="picker-ch-btn ${cKey === state.activeChapterKey ? 'active' : ''}" data-chapter-key="${cKey}">${cNum}</button>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderVerseBar(ctx, book, ch, vObj) {
  const { state, cloud } = ctx;
  const refKey = `${state.activeChapterKey}:${vObj.v}`;
  const isBm = cloud.isBookmarked(refKey);
  const hl = cloud.getHighlight(refKey);

  return `
    <div class="floating-bar no-print">
      <strong style="font-size:12.5px;white-space:nowrap;">${esc(book.name)} ${ch.chapter}:${vObj.v}</strong>
      <div class="pill-row">
        <div class="color-row">
          ${HIGHLIGHT_COLORS.map(
            (c) =>
              `<button type="button" class="color-dot ${hl === c.id ? 'active' : ''}" style="background:${c.hex};" data-hl-color="${c.id}" aria-label="${c.label}"></button>`
          ).join('')}
        </div>
        ${hl ? `<button type="button" class="btn btn-sm btn-ghost" data-hl-color="">지우기</button>` : ''}
        <button type="button" class="btn btn-sm btn-primary" id="btn-verse-bm">
          ${icon(isBm ? 'bookmarkFilled' : 'bookmark', 13)} 북마크
        </button>
        <button type="button" class="btn btn-sm" id="btn-verse-copy">
          ${icon('copy', 13)} 복사
        </button>
        <button type="button" class="icon-btn" id="btn-verse-close" aria-label="선택 해제">${icon('close', 14)}</button>
      </div>
    </div>
  `;
}

function renderStudy(state, study) {
  if (!study) return '';
  return `
    <section class="sheet-paper study-section no-print">
      <div class="toolbar" style="margin-bottom:12px;">
        <div class="segmented" role="tablist">
          ${[
            ['commentary', '해설'],
            ['meditation', '묵상'],
            ['qa', 'Q&A']
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" class="${state.studyTab === id ? 'active' : ''}" data-study-tab="${id}">${lbl}</button>`
            )
            .join('')}
        </div>
      </div>
      ${
        state.studyTab === 'commentary'
          ? `<div class="stack-sm">
               <p style="font-size:13.5px;font-weight:600;">${esc(study.summary)}</p>
               <p class="dev-body">${esc(study.commentary)}</p>
             </div>`
          : state.studyTab === 'meditation'
          ? `<p class="dev-body">${esc(study.meditation)}</p>`
          : (study.qa || [])
              .map(
                (qa) => `
                <div class="study-qa">
                  <div style="font-weight:600;font-size:13.5px;margin-bottom:4px;">${esc(qa.q)}</div>
                  <div class="muted" style="font-size:13px;line-height:1.65;">${esc(qa.a)}</div>
                </div>`
              )
              .join('')
      }
    </section>
  `;
}

export function renderBible(ctx) {
  const { state, cloud, audio } = ctx;
  const ch = getChapterData(state.activeChapterKey, state.customChapters);
  const book = getBook(ch.bookId);
  const prevKey = getAdjacentChapterKey(state.activeChapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.activeChapterKey, 1);
  const unit = book.id === 'psa' ? '편' : '장';
  const chLabel = `${book.name} ${ch.chapter}${unit}`;
  const pickerBook = getBook(state.pickerBookId || ch.bookId);
  const selectedVerseObj = state.selectedVerse
    ? ch.verses.find((v) => v.v === state.selectedVerse)
    : null;

  return `
    <div class="reading-col stack-md">
      <div class="toolbar no-print">
        <button class="btn" id="btn-toggle-picker" type="button">
          ${esc(chLabel)} ${icon('chevronDown', 14)}
        </button>
        <div class="inline-row">
          <button class="btn btn-sm ${state.showEnglish ? 'active' : ''}" id="btn-toggle-en" type="button">한영</button>
          <button class="icon-btn ${audio.speaking ? 'active' : ''}" id="btn-tts-toggle" type="button" aria-label="${audio.speaking ? '낭독 중지' : '음성 낭독'}" title="${audio.speaking ? '낭독 중지' : '음성 낭독'}">
            ${icon(audio.speaking ? 'stop' : 'volume', 15)}
          </button>
          <button class="icon-btn" id="btn-prev-ch" type="button" ${!prevKey ? 'disabled' : ''} aria-label="이전 장">${icon('chevronLeft', 16)}</button>
          <button class="icon-btn" id="btn-next-ch" type="button" ${!nextKey ? 'disabled' : ''} aria-label="다음 장">${icon('chevronRight', 16)}</button>
        </div>
      </div>

      ${state.showBookPicker ? renderPicker(state, pickerBook) : ''}
      ${selectedVerseObj ? renderVerseBar(ctx, book, ch, selectedVerseObj) : ''}

      <article class="sheet-paper">
        <div class="chapter-head">
          <h1>${ch.title && ch.title !== chLabel ? `${esc(chLabel)} · ${esc(ch.title)}` : esc(chLabel)}</h1>
          ${state.showEnglish ? `<span class="soft" style="font-size:12px;">${esc(book.en)} ${ch.chapter}</span>` : ''}
        </div>

        ${
          ch.loading
            ? `<div class="empty-state">불러오는 중...</div>`
            : `<div id="verses-list">
                ${ch.verses
                  .map((v) => {
                    const refKey = `${state.activeChapterKey}:${v.v}`;
                    const hl = cloud.getHighlight(refKey);
                    const bm = cloud.getBookmarkByRefKey(refKey);
                    const isSel = state.selectedVerse === v.v;
                    const isSpk = state.speakingVerse === v.v;
                    return `
                      <div class="verse-row ${hl ? `hl-${hl}` : ''} ${isSel ? 'selected' : ''} ${isSpk ? 'speaking' : ''}" data-verse="${v.v}">
                        <div class="scripture-font">
                          <span class="verse-num">${v.v}</span>${esc(v.ko)}
                          ${bm ? `<span class="soft" style="margin-left:5px;vertical-align:middle;" title="북마크">${icon('bookmarkFilled', 12)}</span>` : ''}
                        </div>
                        ${state.showEnglish && v.en ? `<div class="verse-en">${esc(v.en)}</div>` : ''}
                        ${bm?.note ? `<div class="verse-note">${esc(bm.note)}</div>` : ''}
                      </div>`;
                  })
                  .join('')}
              </div>`
        }
      </article>

      ${renderStudy(state, ch.study)}
    </div>
  `;
}

export function mountBible(ctx) {
  const { state, cloud, audio, render, navigateTo, ensureApprovedUser, openBookmarkModal } = ctx;

  const togglePicker = document.getElementById('btn-toggle-picker');
  if (togglePicker) {
    togglePicker.onclick = () => {
      state.showBookPicker = !state.showBookPicker;
      if (state.showBookPicker) state.pickerBookId = parseChapterKey(state.activeChapterKey).bookId;
      render();
    };
  }
  const closePicker = document.getElementById('btn-close-picker');
  if (closePicker) closePicker.onclick = () => { state.showBookPicker = false; render(); };

  const toggleEn = document.getElementById('btn-toggle-en');
  if (toggleEn) {
    toggleEn.onclick = () => {
      state.showEnglish = !state.showEnglish;
      if (state.showEnglish && !isKjvLoaded()) {
        ensureKjvLoaded(() => render()).catch(() => {});
      }
      render();
    };
  }

  const ttsBtn = document.getElementById('btn-tts-toggle');
  if (ttsBtn) {
    ttsBtn.onclick = () => {
      if (audio.speaking) {
        audio.stopSpeech();
        state.speakingVerse = null;
        render();
        return;
      }
      const ch = getChapterData(state.activeChapterKey, state.customChapters);
      if (!ch.verses.length) return showToast('성경 본문을 불러오는 중입니다.');
      audio.speakScripture(
        ch.verses,
        'ko',
        state.speechRate,
        (vNum) => { state.speakingVerse = vNum; render(); },
        (errMsg) => { state.speakingVerse = null; if (errMsg) showToast(errMsg); render(); }
      );
    };
  }

  const prevKey = getAdjacentChapterKey(state.activeChapterKey, -1);
  const nextKey = getAdjacentChapterKey(state.activeChapterKey, 1);
  const prevCh = document.getElementById('btn-prev-ch');
  if (prevCh) prevCh.onclick = () => { if (prevKey) navigateTo({ tab: 'bible', chapterKey: prevKey }); };
  const nextCh = document.getElementById('btn-next-ch');
  if (nextCh) nextCh.onclick = () => { if (nextKey) navigateTo({ tab: 'bible', chapterKey: nextKey }); };

  document.querySelectorAll('[data-testament]').forEach((el) => {
    el.onclick = () => { state.bookTestamentFilter = el.dataset.testament; render(); };
  });
  document.querySelectorAll('[data-book-id]').forEach((el) => {
    el.onclick = () => {
      const bId = el.dataset.bookId;
      state.pickerBookId = bId;
      if (getBook(bId).chapters === 1) navigateTo({ tab: 'bible', chapterKey: `${bId}:1` });
      else render();
    };
  });
  document.querySelectorAll('[data-chapter-key]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: 'bible', chapterKey: el.dataset.chapterKey });
  });
  document.querySelectorAll('[data-verse]').forEach((el) => {
    el.onclick = () => {
      const v = parseInt(el.dataset.verse, 10);
      state.selectedVerse = state.selectedVerse === v ? null : v;
      render();
    };
  });
  document.querySelectorAll('[data-hl-color]').forEach((el) => {
    el.onclick = async () => {
      if (!state.selectedVerse) return;
      const user = await ensureApprovedUser();
      if (!user) return;
      const refKey = `${state.activeChapterKey}:${state.selectedVerse}`;
      try {
        await cloud.setHighlight(refKey, state.activeChapterKey, state.selectedVerse, el.dataset.hlColor || null);
      } catch {
        showToast('형광펜 저장에 실패했습니다.');
      }
    };
  });

  const verseClose = document.getElementById('btn-verse-close');
  if (verseClose) verseClose.onclick = () => { state.selectedVerse = null; render(); };

  const verseBm = document.getElementById('btn-verse-bm');
  if (verseBm && state.selectedVerse) {
    verseBm.onclick = () => {
      const ch = getChapterData(state.activeChapterKey, state.customChapters);
      const book = getBook(ch.bookId);
      const vObj = ch.verses.find((v) => v.v === state.selectedVerse);
      if (!vObj) return;
      openBookmarkModal({
        type: 'bible',
        refKey: `${state.activeChapterKey}:${vObj.v}`,
        chapterKey: state.activeChapterKey,
        verse: vObj.v,
        title: `${book.name} ${ch.chapter}:${vObj.v}`,
        content: vObj.ko
      });
    };
  }

  const verseCopy = document.getElementById('btn-verse-copy');
  if (verseCopy && state.selectedVerse) {
    verseCopy.onclick = () => {
      const ch = getChapterData(state.activeChapterKey, state.customChapters);
      const book = getBook(ch.bookId);
      const vObj = ch.verses.find((v) => v.v === state.selectedVerse);
      if (!vObj) return;
      navigator.clipboard?.writeText(`"${vObj.ko}" — ${book.name} ${ch.chapter}:${vObj.v}`).catch(() => {});
      showToast('복사되었습니다.');
    };
  }

  document.querySelectorAll('[data-study-tab]').forEach((el) => {
    el.onclick = () => { state.studyTab = el.dataset.studyTab; render(); };
  });

  const importBibleInput = document.getElementById('input-import-bible');
  if (importBibleInput) {
    importBibleInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed && typeof parsed === 'object') {
          state.customChapters = { ...state.customChapters, ...parsed };
          showToast(`${Object.keys(parsed).length}장 불러왔습니다.`);
          render();
        }
      } catch {
        showToast('JSON 형식을 확인해 주세요.');
      }
    };
  }
}
