/**
 * Today View — Editorial Daily Devotional & Quick Search Entry
 */

import { DAILY_DEVOTIONALS } from '../data.js';
import { esc, icon } from '../ui/dom.js';

export function renderToday(ctx) {
  const { state, cloud } = ctx;
  const dev = DAILY_DEVOTIONALS[state.devotionalIdx % DAILY_DEVOTIONALS.length];
  const isBm = cloud.isBookmarked(`dev:${dev.id}`);

  return `
    <div class="reading-col stack-md">
      <form id="today-search-form" class="search-field" role="search">
        <span class="search-icon">${icon('search', 15)}</span>
        <input
          class="input"
          id="today-search-input"
          placeholder="성경, 찬송가, 예배순서지 검색"
          autocomplete="off"
        />
        <span class="search-trailing"><kbd class="kbd">⌘K</kbd></span>
      </form>

      <article class="sheet-paper">
        <div class="toolbar">
          <div class="inline-row">
            <span class="badge-subtle">${esc(dev.verseRef)}</span>
            <span class="soft" style="font-size:12px;">${esc(dev.dateLabel)}</span>
          </div>
          <div class="inline-row">
            <button class="btn btn-sm btn-ghost" id="btn-dev-open-bible" type="button">본문</button>
            <button class="icon-btn" id="btn-dev-bm" type="button" aria-label="${isBm ? '북마크 편집' : '북마크'}" title="${isBm ? '북마크 편집' : '북마크'}">
              ${icon(isBm ? 'bookmarkFilled' : 'bookmark', 15)}
            </button>
            <button class="btn btn-sm btn-ghost" id="btn-dev-next" type="button">
              다음 ${icon('chevronRight', 13)}
            </button>
          </div>
        </div>

        <h1 class="dev-title">${esc(dev.title)}</h1>
        <blockquote class="dev-quote scripture-font">${esc(dev.verseText)}</blockquote>

        <div class="dev-section">
          <div class="dev-label">묵상</div>
          <p class="dev-body">${esc(dev.meditation)}</p>
        </div>
        <div class="dev-section">
          <div class="dev-label">기도</div>
          <p class="dev-body">${esc(dev.prayer)}</p>
        </div>
        <div class="dev-section">
          <div class="dev-label">십자가</div>
          <p class="dev-body">${esc(dev.crossThought)}</p>
        </div>
      </article>
    </div>
  `;
}

export function mountToday(ctx) {
  const { state, render, navigateTo, openBookmarkModal } = ctx;
  const dev = DAILY_DEVOTIONALS[state.devotionalIdx % DAILY_DEVOTIONALS.length];

  const form = document.getElementById('today-search-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      state.searchQuery = document.getElementById('today-search-input')?.value || '';
      state.tab = 'search';
      render();
      requestAnimationFrame(() => document.getElementById('fuzzy-search-input')?.focus());
    };
  }

  const openBible = document.getElementById('btn-dev-open-bible');
  if (openBible) {
    openBible.onclick = () => navigateTo({ tab: 'bible', chapterKey: dev.chapterKey });
  }

  const bmBtn = document.getElementById('btn-dev-bm');
  if (bmBtn) {
    bmBtn.onclick = () => {
      openBookmarkModal({
        type: 'devotional',
        refKey: `dev:${dev.id}`,
        chapterKey: dev.chapterKey,
        title: `${dev.verseRef} — ${dev.title}`,
        content: dev.verseText,
        tags: ['위로', '감사']
      });
    };
  }

  const nextBtn = document.getElementById('btn-dev-next');
  if (nextBtn) {
    nextBtn.onclick = () => {
      state.devotionalIdx = (state.devotionalIdx + 1) % DAILY_DEVOTIONALS.length;
      render();
    };
  }
}
