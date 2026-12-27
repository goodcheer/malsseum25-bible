/**
 * Approval Request View — Exclusive view for unauthenticated, pending, or rejected users.
 */

import { esc, icon, showToast } from '../ui/dom.js';

export function renderApproval(ctx) {
  const { cloud } = ctx;

  if (!cloud.authReady || (cloud.user && !cloud.isAdmin() && !cloud.profileLoaded)) {
    return `
      <div class="reading-col empty-state">
        ${icon('shield', 22)}
        <span>권한 확인 중...</span>
      </div>
    `;
  }

  if (!cloud.user) {
    return `
      <div class="reading-col sheet-paper stack-md" style="max-width:460px;margin:24px auto;text-align:center;">
        <div style="display:flex;justify-content:center;color:var(--accent);">${icon('shield', 28)}</div>
        <h1 style="font-size:21px;font-weight:600;letter-spacing:-0.02em;">환영합니다</h1>
        <p class="onb-lead">처음 오셨다면 아래 버튼을 눌러 Google 로그인 후 사용 승인을 요청해 주세요.</p>
        <div>
          <button class="btn btn-primary onb-action-btn" id="btn-approval-signin" type="button">Google 로그인</button>
        </div>
      </div>
    `;
  }

  const profile = cloud.userProfile || {};
  const role = cloud.getRole();
  const isRejected = role === 'rejected';
  const email = profile.email || cloud.user.email || '';

  return `
    <div class="reading-col sheet-paper stack-md" style="max-width:520px;margin:16px auto;">
      <div class="between">
        <div>
          <h1 style="font-size:20px;font-weight:600;letter-spacing:-0.02em;">승인 요청</h1>
          ${email ? `<div class="sheet-meta">${esc(email)}</div>` : ''}
        </div>
        <span class="badge-subtle">${isRejected ? '거절' : '대기'}</span>
      </div>
      <p class="onb-lead">${
        isRejected
          ? '현재 사용 승인이 제한되어 있습니다. 필요하시면 정보를 수정해 다시 요청해 주세요.'
          : '이름을 적고 아래 ‘요청 저장’을 누르시면 관리자가 확인 후 바로 열어 드립니다.'
      }</p>

      <form id="approval-request-form" class="stack-sm">
        <div class="meta-grid">
          <div class="field">
            <label for="appr-name">이름</label>
            <input class="input" id="appr-name" maxlength="80" value="${esc(profile.displayName || cloud.user.displayName || '')}" required />
          </div>
          <div class="field">
            <label for="appr-church">소속 교회</label>
            <input class="input" id="appr-church" maxlength="100" value="${esc(profile.churchName || '')}" placeholder="OO교회" />
          </div>
        </div>
        <div class="field">
          <label for="appr-note">요청 메모</label>
          <textarea class="textarea" id="appr-note" maxlength="300">${esc(profile.requestNote || '')}</textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button class="btn btn-primary onb-action-btn" type="submit">요청 저장</button>
        </div>
      </form>
    </div>
  `;
}

export function mountApproval(ctx) {
  const { cloud, ensureSignedIn } = ctx;

  const signInBtn = document.getElementById('btn-approval-signin');
  if (signInBtn) {
    signInBtn.onclick = () => ensureSignedIn();
  }

  const form = document.getElementById('approval-request-form');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await cloud.updateOwnApprovalRequest({
          displayName: document.getElementById('appr-name').value,
          churchName: document.getElementById('appr-church').value,
          requestNote: document.getElementById('appr-note').value
        });
        showToast('요청이 저장되었습니다.');
      } catch {
        showToast('저장에 실패했습니다.');
      }
    };
  }
}
