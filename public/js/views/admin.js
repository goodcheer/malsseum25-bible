/**
 * Admin View — Minimal RBAC User Approval Table (IME-safe search)
 */

import { fuzzySearchItems } from '../fuzzySearch.js';
import { bindImeInput, esc, icon, showToast } from '../ui/dom.js';

const ROLE_LABEL = {
  admin: '관리자',
  approved: '승인',
  rejected: '거절',
  pending: '대기'
};

function renderUsersHtml(ctx) {
  const { state, cloud } = ctx;
  let filtered = cloud.allUsers.filter(
    (u) => state.adminRoleFilter === 'ALL' || u.role === state.adminRoleFilter
  );

  if (state.adminSearchQuery.trim()) {
    const corpus = filtered.map((u) => ({
      id: u.uid,
      type: 'user',
      title: `${u.displayName || ''} ${u.churchName || ''}`,
      subtitle: u.email || '',
      body: `${u.requestNote || ''} ${u.role || ''}`,
      tags: [u.role],
      raw: u
    }));
    filtered = fuzzySearchItems(corpus, state.adminSearchQuery, { limit: 100 }).map((r) => r.item.raw);
  }

  if (!filtered.length) {
    return `<div class="empty-state"><span>표시할 사용자가 없습니다</span></div>`;
  }

  return `
    <div class="list-stack">
      ${filtered
        .map((u) => {
          const isSelf = u.uid === cloud.user?.uid;
          const dateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString('ko-KR') : '';
          return `
            <div class="list-row">
              <div class="list-row-main">
                <div class="inline-row" style="gap:6px;flex-wrap:wrap;">
                  <span class="list-row-title">${esc(u.displayName || '이름 없음')}</span>
                  <span class="badge-subtle">${ROLE_LABEL[u.role] || esc(u.role)}</span>
                  ${isSelf ? '<span class="soft" style="font-size:11px;">본인</span>' : ''}
                </div>
                <div class="list-row-meta">${esc(u.email)}${u.churchName ? ` · ${esc(u.churchName)}` : ''}${dateStr ? ` · ${esc(dateStr)}` : ''}</div>
                ${u.requestNote ? `<div class="list-row-snippet">${esc(u.requestNote)}</div>` : ''}
              </div>
              ${
                isSelf
                  ? ''
                  : `<div class="list-row-actions" style="flex-wrap:wrap;justify-content:flex-end;">
                      ${u.role !== 'approved' ? `<button type="button" class="btn btn-sm btn-primary" data-set-role="approved" data-uid="${esc(u.uid)}">승인</button>` : ''}
                      ${u.role !== 'pending' ? `<button type="button" class="btn btn-sm btn-ghost" data-set-role="pending" data-uid="${esc(u.uid)}">대기</button>` : ''}
                      ${u.role !== 'rejected' ? `<button type="button" class="btn btn-sm btn-danger-ghost" data-set-role="rejected" data-uid="${esc(u.uid)}">거절</button>` : ''}
                      <button type="button" class="icon-btn" data-del-user="${esc(u.uid)}" aria-label="삭제" title="삭제">${icon('trash', 14)}</button>
                    </div>`
              }
            </div>`;
        })
        .join('')}
    </div>
  `;
}

function bindUserRows(ctx, scope) {
  if (!scope) return;
  const { cloud } = ctx;
  scope.querySelectorAll('[data-set-role]').forEach((el) => {
    el.onclick = async () => {
      try {
        await cloud.setUserRole(el.dataset.uid, el.dataset.setRole);
        showToast(`${ROLE_LABEL[el.dataset.setRole] || el.dataset.setRole} 처리되었습니다.`);
      } catch {
        showToast('변경에 실패했습니다.');
      }
    };
  });
  scope.querySelectorAll('[data-del-user]').forEach((el) => {
    el.onclick = async () => {
      try {
        await cloud.deleteUserRecord(el.dataset.delUser);
        showToast('삭제되었습니다.');
      } catch {
        showToast('삭제에 실패했습니다.');
      }
    };
  });
}

export function renderAdmin(ctx) {
  const { state, cloud } = ctx;
  if (!cloud.isAdmin()) {
    return `<div class="reading-col empty-state">${icon('shield', 22)}<h1>관리자 전용</h1></div>`;
  }

  const users = cloud.allUsers;
  const counts = {
    all: users.length,
    pending: users.filter((u) => u.role === 'pending').length,
    approved: users.filter((u) => u.role === 'approved').length,
    rejected: users.filter((u) => u.role === 'rejected').length,
    admin: users.filter((u) => u.role === 'admin').length
  };

  return `
    <div class="reading-col stack-md">
      <div class="toolbar">
        <h1 style="font-size:18px;font-weight:600;letter-spacing:-0.02em;">권한 관리</h1>
        <span class="soft" style="font-size:12px;">공용 순서지 ${cloud.sharedOrders.length}</span>
      </div>

      <div class="stack-sm">
        <div class="search-field">
          <span class="search-icon">${icon('search', 15)}</span>
          <input
            class="input"
            id="admin-user-search"
            value="${esc(state.adminSearchQuery)}"
            placeholder="이름, 이메일, 교회 검색"
            autocomplete="off"
          />
        </div>

        <div class="segmented">
          ${[
            ['ALL', `전체 ${counts.all}`],
            ['pending', `대기 ${counts.pending}`],
            ['approved', `승인 ${counts.approved}`],
            ['rejected', `거절 ${counts.rejected}`],
            ['admin', `관리자 ${counts.admin}`]
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" class="${state.adminRoleFilter === id ? 'active' : ''}" data-admin-filter="${id}">${lbl}</button>`
            )
            .join('')}
        </div>
      </div>

      <div id="admin-user-results">${renderUsersHtml(ctx)}</div>
    </div>
  `;
}

export function mountAdmin(ctx) {
  const { state, render } = ctx;
  const input = document.getElementById('admin-user-search');
  bindImeInput(input, (value) => {
    state.adminSearchQuery = value;
    const resultsEl = document.getElementById('admin-user-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderUsersHtml(ctx);
      bindUserRows(ctx, resultsEl);
    }
  });
  document.querySelectorAll('[data-admin-filter]').forEach((el) => {
    el.onclick = () => { state.adminRoleFilter = el.dataset.adminFilter; render(); };
  });
  bindUserRows(ctx, document.getElementById('admin-user-results'));
}
