/**
 * Shared DOM helpers: HTML escaping, toast notifications, IME-safe search binding,
 * and minimal 16px monochrome inline SVG icons.
 */

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

/**
 * Shared Korean IME-safe input binder.
 * Never triggers full render(); optionally debounces typing and always flushes on compositionend.
 */
export function bindImeInput(inputEl, onUpdate, { debounceMs = 0 } = {}) {
  if (!inputEl) return;
  let timer = null;
  const flush = (val) => {
    clearTimeout(timer);
    onUpdate(val);
  };
  inputEl.oninput = (e) => {
    const val = e.target.value;
    if (debounceMs > 0 && val.trim()) {
      clearTimeout(timer);
      timer = setTimeout(() => onUpdate(val), debounceMs);
    } else {
      flush(val);
    }
  };
  inputEl.addEventListener('compositionend', (e) => flush(e.target.value));
}

const ICONS = {
  cross: '<path d="M12 3v18M6.5 8.5h11"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a7 7 0 1 0 11 11Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"/><path d="M4 19.5V5.5M8 7.5h8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2"/>',
  bookmark: '<path d="M6 3.5h12v17l-6-4-6 4Z"/>',
  bookmarkFilled: '<path d="M6 3.5h12v17l-6-4-6 4Z" fill="currentColor"/>',
  scroll: '<path d="M6 4h12v16H6z"/><path d="M9 8.5h6M9 12h6M9 15.5h4"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6Z"/>',
  play: '<path d="M7 5v14l11-7Z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.8" fill="currentColor" stroke="none"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  print: '<path d="M7 8V3h10v5M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3"/><rect x="7" y="14" width="10" height="7"/>',
  external: '<path d="M14 4h6v6M10 14 20 4M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16"/>',
  upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4M4 19h16"/>',
  sliders: '<path d="M4 7h10m4 0h2M4 17h4m4 0h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  volume: '<path d="M5 9v6h4l5 4V5L9 9ZM17.5 8.5a5 5 0 0 1 0 7M19.8 6.2a8.5 8.5 0 0 1 0 11.6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17ZM13.5 6.5l4 4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2.1-2.5 3.7"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none"/>'
};

export function icon(name, size = 15) {
  const paths = ICONS[name] || '';
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function renderHymnSearchNoticeHtml(popoverId = 'hymn-lyrics-info') {
  return `
    <div class="search-notice" data-info-popover>
      <span>찬송가 가사 검색 미지원</span>
      <button
        type="button"
        class="info-popover-btn"
        data-info-popover-btn
        aria-expanded="false"
        aria-controls="${esc(popoverId)}"
        aria-label="찬송가 가사 검색 미지원 이유"
        title="이유 보기"
      >${icon('info', 14)}</button>
      <div class="info-popover" id="${esc(popoverId)}" role="tooltip">
        <strong>가사 검색을 지원하지 않는 이유</strong>
        <p>21세기 새찬송가 가사는 저작권 보호 대상이어서 서비스에 내장하지 않았습니다. 장수(새찬송가·통일찬송가) 또는 제목으로 검색해 주세요.</p>
      </div>
    </div>
  `;
}

function closeAllInfoPopovers(except = null) {
  document.querySelectorAll('[data-info-popover].open').forEach((wrap) => {
    if (wrap === except) return;
    wrap.classList.remove('open');
    wrap.querySelector('[data-info-popover-btn]')?.setAttribute('aria-expanded', 'false');
  });
}

export function bindInfoPopovers(scope = document) {
  if (!scope) return;
  if (!bindInfoPopovers._globalBound && typeof document !== 'undefined') {
    bindInfoPopovers._globalBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target?.closest?.('[data-info-popover]')) closeAllInfoPopovers();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllInfoPopovers();
    });
  }
  scope.querySelectorAll('[data-info-popover-btn]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const wrap = btn.closest('[data-info-popover]');
      if (!wrap) return;
      const nextOpen = !wrap.classList.contains('open');
      closeAllInfoPopovers(wrap);
      wrap.classList.toggle('open', nextOpen);
      btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    };
  });
}
