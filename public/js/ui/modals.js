/**
 * Minimal Modals: Approval Request & Bookmark / Meditation Note Editor
 */

import { HIGHLIGHT_COLORS } from '../cloudStore.js';
import { auth } from '../firebase.js';
import { esc, icon, showToast } from './dom.js';

export function closeModal() {
  const container = document.getElementById('modal-container');
  if (container) container.innerHTML = '';
}

export function openApprovalRequestModal(ctx) {
  const { cloud } = ctx;
  if (!cloud.user) return;
  const profile = cloud.userProfile || {};
  const container = document.getElementById('modal-container');
  if (!container) return;

  container.innerHTML = `
    <div class="modal-backdrop" id="appr-modal-bg">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2>승인 요청</h2>
          <button class="icon-btn" id="appr-modal-close" aria-label="닫기">${icon('close', 16)}</button>
        </div>
        <form id="modal-approval-form" class="stack-sm">
          <div class="field">
            <label for="m-appr-name">이름</label>
            <input class="input" id="m-appr-name" maxlength="80" value="${esc(profile.displayName || cloud.user.displayName || '')}" required />
          </div>
          <div class="field">
            <label for="m-appr-church">소속 교회</label>
            <input class="input" id="m-appr-church" maxlength="100" value="${esc(profile.churchName || '')}" placeholder="OO교회" />
          </div>
          <div class="field">
            <label for="m-appr-note">요청 메모</label>
            <textarea class="textarea" id="m-appr-note" maxlength="300">${esc(profile.requestNote || '')}</textarea>
          </div>
          <div class="modal-foot">
            <button class="btn" type="button" id="appr-modal-cancel">취소</button>
            <button class="btn btn-primary" type="submit">저장</button>
          </div>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#appr-modal-close').onclick = closeModal;
  container.querySelector('#appr-modal-cancel').onclick = closeModal;
  container.querySelector('#appr-modal-bg').onclick = (e) => {
    if (e.target.id === 'appr-modal-bg') closeModal();
  };
  container.querySelector('#modal-approval-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await cloud.updateOwnApprovalRequest({
        displayName: container.querySelector('#m-appr-name').value,
        churchName: container.querySelector('#m-appr-church').value,
        requestNote: container.querySelector('#m-appr-note').value
      });
      closeModal();
      showToast('요청이 저장되었습니다.');
    } catch {
      showToast('저장에 실패했습니다.');
    }
  };
}

export function openBookmarkModal(ctx, entry) {
  const { cloud, ensureApprovedUser } = ctx;
  const existing = cloud.getBookmarkByRefKey(entry.refKey) || {
    ...entry,
    tags: entry.tags || ['위로'],
    note: entry.note || '',
    color: cloud.getHighlight(entry.refKey) || 'yellow'
  };
  const allTags = cloud.allTags();
  const selectedTags = new Set(existing.tags || []);
  let selectedColor = existing.color || 'yellow';

  const container = document.getElementById('modal-container');
  if (!container) return;

  const drawModal = () => {
    const saveLabel = !auth.currentUser
      ? '로그인 후 저장'
      : !cloud.isApprovedOrAdmin()
      ? '승인 요청'
      : '저장';

    container.innerHTML = `
      <div class="modal-backdrop" id="bm-modal-bg">
        <div class="modal-card" role="dialog" aria-modal="true">
          <div class="modal-head">
            <h2>${esc(existing.title)}</h2>
            <button class="icon-btn" id="bm-modal-close" aria-label="닫기">${icon('close', 16)}</button>
          </div>

          <p class="modal-excerpt ${existing.type === 'worship' ? 'worship-url-excerpt' : 'scripture-font'}">${esc(existing.content)}</p>

          <div class="stack-sm">
            <div class="field">
              <label>색상</label>
              <div class="color-row">
                ${HIGHLIGHT_COLORS.map(
                  (c) =>
                    `<button type="button" class="color-dot ${selectedColor === c.id ? 'active' : ''}" style="background:${c.hex};" data-modal-color="${c.id}" aria-label="${c.label}"></button>`
                ).join('')}
              </div>
            </div>

            <div class="field">
              <label>태그</label>
              <div class="pill-row">
                ${allTags
                  .map(
                    (t) =>
                      `<button type="button" class="chip ${selectedTags.has(t) ? 'active' : ''}" data-modal-tag="${esc(t)}">${esc(t)}</button>`
                  )
                  .join('')}
              </div>
              <div class="inline-row" style="margin-top:6px;">
                <input class="input" id="bm-new-tag" maxlength="30" placeholder="새 태그" />
                <button type="button" class="btn btn-sm" id="bm-add-tag">추가</button>
              </div>
            </div>

            <div class="field">
              <label for="bm-note-input">메모</label>
              <textarea class="textarea" id="bm-note-input" maxlength="2000">${esc(existing.note || '')}</textarea>
            </div>
          </div>

          <div class="modal-foot between">
            ${
              cloud.isBookmarked(existing.refKey)
                ? '<button class="btn btn-danger-ghost" id="bm-modal-delete">삭제</button>'
                : '<span></span>'
            }
            <button class="btn btn-primary" id="bm-modal-save">${saveLabel}</button>
          </div>
        </div>
      </div>
    `;

    const captureNote = () => {
      existing.note = container.querySelector('#bm-note-input')?.value || '';
    };

    container.querySelector('#bm-modal-close').onclick = closeModal;
    container.querySelector('#bm-modal-bg').onclick = (e) => {
      if (e.target.id === 'bm-modal-bg') closeModal();
    };
    container.querySelectorAll('[data-modal-color]').forEach((el) => {
      el.onclick = () => {
        selectedColor = el.dataset.modalColor;
        captureNote();
        drawModal();
      };
    });
    container.querySelectorAll('[data-modal-tag]').forEach((el) => {
      el.onclick = () => {
        const t = el.dataset.modalTag;
        if (selectedTags.has(t)) selectedTags.delete(t);
        else selectedTags.add(t);
        captureNote();
        drawModal();
      };
    });
    container.querySelector('#bm-add-tag').onclick = () => {
      const val = container.querySelector('#bm-new-tag').value.trim().slice(0, 30);
      if (!val) return;
      if (!allTags.includes(val)) allTags.push(val);
      selectedTags.add(val);
      captureNote();
      drawModal();
    };
    const delBtn = container.querySelector('#bm-modal-delete');
    if (delBtn) {
      delBtn.onclick = async () => {
        const user = await ensureApprovedUser();
        if (!user) return;
        try {
          await cloud.removeBookmark(existing.refKey);
          closeModal();
          showToast('삭제되었습니다.');
        } catch {
          showToast('삭제에 실패했습니다.');
        }
      };
    }
    container.querySelector('#bm-modal-save').onclick = async () => {
      const user = await ensureApprovedUser();
      if (!user) return;
      try {
        await cloud.saveBookmark({
          ...existing,
          tags: Array.from(selectedTags),
          note: container.querySelector('#bm-note-input').value.trim(),
          color: selectedColor
        });
        closeModal();
        showToast('저장되었습니다.');
      } catch {
        showToast('저장에 실패했습니다.');
      }
    };
  };

  drawModal();
}
