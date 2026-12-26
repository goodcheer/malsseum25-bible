/**
 * Worship Order View — Split Pane List & Clean Liturgy Sheet
 */

import { hasChapterKey } from '../bibleLoader.js';
import { INITIAL_WORSHIP_ORDERS } from '../data.js';
import { getAllWorshipOrders, getEffectiveMeta, interpolateMeta } from '../state.js';
import { esc, icon, showToast } from '../ui/dom.js';
import {
  mountWorshipImporter,
  performLiveWorshipSearch,
  renderWorshipImporter
} from '../ui/worshipImporter.js';

const WORSHIP_CATS = [
  ['ALL', '전체'],
  ['추도예배', '추도'],
  ['명절예배', '명절'],
  ['주일예배', '주일'],
  ['감사예배', '감사'],
  ['특별예배', '특별'],
  ['가정예배', '가정']
];

export function renderWorship(ctx) {
  const { state, cloud } = ctx;
  const allOrders = getAllWorshipOrders(cloud);
  const filtered = allOrders.filter(
    (o) => state.worshipCategory === 'ALL' || o.category === state.worshipCategory
  );
  const activeOrder =
    allOrders.find((o) => o.id === state.activeOrderId) || filtered[0] || allOrders[0];
  const meta = activeOrder ? getEffectiveMeta(activeOrder) : {};
  const isBm = activeOrder && cloud.isBookmarked(`worship:${activeOrder.id}`);
  const isOwned = Boolean(
    activeOrder && !activeOrder.isShared && cloud.user && activeOrder.ownerId === cloud.user.uid
  );
  const isShared = Boolean(activeOrder?.isShared);

  return `
    <div class="split-pane">
      <aside class="split-sidebar no-print">
        <div class="between">
          <strong style="font-size:15px;letter-spacing:-0.02em;">예배순서지</strong>
          <button type="button" class="icon-btn" id="btn-open-importer" title="가져오기" aria-label="가져오기">
            ${icon('plus', 16)}
          </button>
        </div>

        <div class="pill-row">
          ${WORSHIP_CATS.map(
            ([id, lbl]) =>
              `<button type="button" class="chip ${state.worshipCategory === id ? 'active' : ''}" data-w-cat="${id}">${lbl}</button>`
          ).join('')}
        </div>

        <div class="list-stack split-list">
          ${filtered
            .map((o) => {
              const origin = o.isShared ? '공용' : o.ownerId ? '내 저장' : '표준';
              return `
                <button type="button" class="list-row ${activeOrder && o.id === activeOrder.id ? 'active' : ''}" data-order-id="${esc(o.id)}">
                  <div class="list-row-main">
                    <div class="list-row-title">${esc(o.title)}</div>
                    <div class="list-row-meta">${esc(o.category)} · ${origin}</div>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
      </aside>

      <div class="stack-md">
        ${state.showLiveImporter ? renderWorshipImporter(state) : ''}

        ${
          activeOrder
            ? `
          <article class="sheet-paper">
            <div class="sheet-head">
              <div style="min-width:0;flex:1;">
                <h1>${esc(activeOrder.title)}</h1>
                <div class="sheet-meta">${esc(activeOrder.category)} · ${esc(activeOrder.sourceName)} · 예장합동</div>
              </div>
              <div class="inline-row no-print" style="flex-wrap:wrap;gap:4px;">
                <button type="button" class="btn btn-sm ${state.worshipEditOpen ? 'active' : ''}" id="btn-order-edit">
                  ${icon('sliders', 13)} 편집
                </button>
                <button type="button" class="icon-btn" id="btn-order-bm" title="북마크" aria-label="북마크">
                  ${icon(isBm ? 'bookmarkFilled' : 'bookmark', 15)}
                </button>
                <button type="button" class="icon-btn" id="btn-order-copy" title="복사" aria-label="복사">${icon('copy', 15)}</button>
                <button type="button" class="icon-btn" id="btn-order-print" title="인쇄" aria-label="인쇄">${icon('print', 15)}</button>
                ${isOwned ? `<button type="button" class="icon-btn" id="btn-order-delete" title="삭제" aria-label="삭제">${icon('trash', 15)}</button>` : ''}
                ${isShared && cloud.isAdmin() ? `<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-shared-order-delete">공용 삭제</button>` : ''}
              </div>
            </div>

            ${
              state.worshipEditOpen
                ? `
              <div class="surface no-print stack-sm" style="margin-top:16px;background:var(--surface-2);">
                <div class="meta-grid">
                  <div class="field"><label>고인 / 대상</label><input class="input" data-meta-field="honoree" value="${esc(meta.honoree || '')}" maxlength="120" /></div>
                  <div class="field"><label>예배 명칭</label><input class="input" data-meta-field="occasion" value="${esc(meta.occasion || '')}" maxlength="120" /></div>
                  <div class="field"><label>인도자</label><input class="input" data-meta-field="leader" value="${esc(meta.leader || '')}" maxlength="120" /></div>
                  <div class="field"><label>대표기도자</label><input class="input" data-meta-field="prayerPerson" value="${esc(meta.prayerPerson || '')}" maxlength="120" /></div>
                </div>
                <div class="inline-row" style="justify-content:flex-end;">
                  ${cloud.isAdmin() ? '<button type="button" class="btn btn-sm" id="btn-publish-shared-order">공용 배포</button>' : ''}
                  <button type="button" class="btn btn-sm btn-primary" id="btn-save-order-cloud">저장</button>
                </div>
              </div>`
                : ''
            }

            <div style="margin-top:6px;">
              ${(activeOrder.steps || [])
                .map(
                  (s) => `
                  <div class="liturgy-step">
                    <div class="liturgy-num">${s.order}</div>
                    <div>
                      <div class="liturgy-head">
                        <strong>${esc(interpolateMeta(s.title, meta))}</strong>
                        <span class="soft" style="font-size:12px;" data-step-leader>${esc(interpolateMeta(s.leader, meta))}</span>
                      </div>
                      <div class="liturgy-content scripture-font">${esc(interpolateMeta(s.content, meta))}</div>
                      <div class="pill-row no-print" style="margin-top:8px;">
                        ${
                          s.bibleRef && hasChapterKey(s.bibleRef.chapterKey, state.customChapters)
                            ? `<button type="button" class="btn btn-sm btn-ghost" data-jump-bible="${esc(s.bibleRef.chapterKey)}">${icon('book', 13)} ${esc(s.bibleRef.label)}</button>`
                            : ''
                        }
                        ${
                          s.hymnNumber && Number(s.hymnNumber) >= 1 && Number(s.hymnNumber) <= 645
                            ? `<button type="button" class="btn btn-sm btn-ghost" data-jump-hymn="${Number(s.hymnNumber)}">${icon('music', 13)} ${Number(s.hymnNumber)}장</button>`
                            : ''
                        }
                      </div>
                    </div>
                  </div>`
                )
                .join('')}
            </div>
          </article>`
            : `<div class="empty-state">순서지가 없습니다</div>`
        }
      </div>
    </div>
  `;
}

export function mountWorship(ctx) {
  const { state, cloud, render, navigateTo, ensureApprovedUser, openBookmarkModal } = ctx;
  const activeOrder = () => getAllWorshipOrders(cloud).find((o) => o.id === state.activeOrderId);

  const openImp = document.getElementById('btn-open-importer');
  if (openImp) {
    openImp.onclick = () => {
      state.showLiveImporter = !state.showLiveImporter;
      render();
      if (state.showLiveImporter && state.worshipImportTab === 'search' && !state.liveSearchResults.length) {
        performLiveWorshipSearch(ctx, state.liveSearchQuery);
      }
    };
  }
  mountWorshipImporter(ctx);

  document.querySelectorAll('[data-w-cat]').forEach((el) => {
    el.onclick = () => { state.worshipCategory = el.dataset.wCat; render(); };
  });
  document.querySelectorAll('[data-order-id]').forEach((el) => {
    el.onclick = () => { state.activeOrderId = el.dataset.orderId; render(); };
  });

  const editBtn = document.getElementById('btn-order-edit');
  if (editBtn) editBtn.onclick = () => { state.worshipEditOpen = !state.worshipEditOpen; render(); };

  document.querySelectorAll('[data-meta-field]').forEach((el) => {
    el.oninput = (e) => {
      const order = activeOrder();
      if (!order) return;
      state.draftMetaOverrides[order.id] = {
        ...(state.draftMetaOverrides[order.id] || {}),
        [el.dataset.metaField]: e.target.value
      };
      const meta = getEffectiveMeta(order);
      document.querySelectorAll('.liturgy-step').forEach((stepEl, i) => {
        const s = order.steps[i];
        if (!s) return;
        const titleEl = stepEl.querySelector('strong');
        const leaderEl = stepEl.querySelector('[data-step-leader]');
        const contentEl = stepEl.querySelector('.liturgy-content');
        if (titleEl) titleEl.textContent = interpolateMeta(s.title, meta);
        if (leaderEl) leaderEl.textContent = interpolateMeta(s.leader, meta);
        if (contentEl) contentEl.textContent = interpolateMeta(s.content, meta);
      });
    };
  });

  const saveBtn = document.getElementById('btn-save-order-cloud');
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const order = activeOrder();
      if (!order || !(await ensureApprovedUser())) return;
      try {
        const saved = await cloud.saveWorshipOrder({ ...order, meta: getEffectiveMeta(order) });
        delete state.draftMetaOverrides[order.id];
        state.activeOrderId = saved.id;
        showToast('저장되었습니다.');
        render();
      } catch {
        showToast('저장에 실패했습니다.');
      }
    };
  }

  const pubBtn = document.getElementById('btn-publish-shared-order');
  if (pubBtn) {
    pubBtn.onclick = async () => {
      if (!cloud.isAdmin()) return;
      const order = activeOrder();
      if (!order) return;
      try {
        const published = await cloud.publishSharedWorshipOrder({ ...order, meta: getEffectiveMeta(order) });
        delete state.draftMetaOverrides[order.id];
        state.activeOrderId = published.id;
        showToast('공용 순서지가 배포되었습니다.');
        render();
      } catch {
        showToast('배포에 실패했습니다.');
      }
    };
  }

  const delBtn = document.getElementById('btn-order-delete');
  if (delBtn) {
    delBtn.onclick = async () => {
      if (!(await ensureApprovedUser())) return;
      await cloud.deleteWorshipOrder(state.activeOrderId);
      state.activeOrderId = INITIAL_WORSHIP_ORDERS[0].id;
      showToast('삭제되었습니다.');
    };
  }
  const sharedDelBtn = document.getElementById('btn-shared-order-delete');
  if (sharedDelBtn) {
    sharedDelBtn.onclick = async () => {
      if (!cloud.isAdmin()) return;
      await cloud.deleteSharedWorshipOrder(state.activeOrderId);
      state.activeOrderId = INITIAL_WORSHIP_ORDERS[0].id;
      showToast('삭제되었습니다.');
    };
  }

  const bmBtn = document.getElementById('btn-order-bm');
  if (bmBtn) {
    bmBtn.onclick = () => {
      const order = activeOrder();
      if (!order) return;
      openBookmarkModal({
        type: 'worship',
        refKey: `worship:${order.id}`,
        title: `[예배순서지] ${order.title}`,
        content: (order.steps || []).map((s) => `${s.order}. ${s.title}`).join(' · '),
        tags: [order.category === '추도예배' ? '추모' : '기도']
      });
    };
  }
  const copyBtn = document.getElementById('btn-order-copy');
  if (copyBtn) {
    copyBtn.onclick = () => {
      const order = activeOrder();
      if (!order) return;
      const meta = getEffectiveMeta(order);
      const text = [
        `[${order.title}]`,
        ...(order.steps || []).map(
          (s) => `${s.order}. ${interpolateMeta(s.title, meta)} (${interpolateMeta(s.leader, meta)})\n${interpolateMeta(s.content, meta)}`
        )
      ].join('\n\n');
      navigator.clipboard?.writeText(text).catch(() => {});
      showToast('복사되었습니다.');
    };
  }
  const printBtn = document.getElementById('btn-order-print');
  if (printBtn) printBtn.onclick = () => window.print();

  document.querySelectorAll('[data-jump-bible]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: 'bible', chapterKey: el.dataset.jumpBible });
  });
  document.querySelectorAll('[data-jump-hymn]').forEach((el) => {
    el.onclick = () => navigateTo({ tab: 'hymns', hymnNumber: parseInt(el.dataset.jumpHymn, 10) });
  });
}
