/**
 * Senior-Friendly Onboarding UX (Optional Walkthrough + Progressive Contextual Tips)
 *
 * Grounded in onboarding UX principles:
 * 1. Deliver immediate value first (live readable font-size picker on Step 1).
 * 2. Minimize cognitive load (3 short steps, plain Korean, high-contrast >=44px targets, always skippable).
 * 3. Progressive contextual help (1-line first-visit coach tips on core tabs, dismissible once).
 * 4. Fear-free exploration (clear way back home + anytime re-open via header ? button).
 */

import { esc, icon, showToast } from './dom.js';

const STORAGE_KEY = 'bible25_senior_onboarding_v1';

export const SENIOR_FONT_PRESETS = [
  { id: 'normal', label: '보통', size: 17, badge: '' },
  { id: 'large', label: '크게', size: 20, badge: '추천' },
  { id: 'xlarge', label: '아주 크게', size: 23, badge: '' }
];

export const CONTEXTUAL_TIPS = {
  bible: {
    tab: 'bible',
    text: '구절을 누르면 형광펜·북마크·읽어주기를 쓸 수 있어요. 위쪽 성경 제목을 누르면 다른 책과 장으로 이동합니다.'
  },
  worship: {
    tab: 'worship',
    text: '가정·명절·추모 버튼을 눌러 원하는 예배 순서지를 고르고, 제목을 누르면 순서지 원문이 바로 열립니다.'
  },
  hymns: {
    tab: 'hymns',
    text: '장수나 제목을 입력해 찾고 ‘찬송가공회 YouTube’를 누르면 바로 들을 수 있어요. ♪ 표시 곡은 악보와 반주도 지원합니다.'
  },
  bookmarks: {
    tab: 'bookmarks',
    text: '저장해 둔 항목을 누르면 해당 성경·찬송·예배 순서지로 바로 이동합니다.'
  }
};

export function createOnboardingStore(storage = null) {
  const backing = storage || (typeof window !== 'undefined' ? window.localStorage : null);

  const load = () => {
    if (!backing) return { completed: false, dismissedTips: {} };
    try {
      const raw = backing.getItem(STORAGE_KEY);
      if (!raw) return { completed: false, dismissedTips: {} };
      const parsed = JSON.parse(raw);
      return {
        completed: Boolean(parsed?.completed),
        dismissedTips: parsed?.dismissedTips && typeof parsed.dismissedTips === 'object' ? { ...parsed.dismissedTips } : {}
      };
    } catch {
      return { completed: false, dismissedTips: {} };
    }
  };

  let data = load();

  const save = () => {
    if (!backing) return;
    try {
      backing.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  };

  return {
    isCompleted() {
      return Boolean(data.completed);
    },
    shouldAutoOpen() {
      return !data.completed;
    },
    markCompleted() {
      data.completed = true;
      save();
    },
    getContextualTip(tab) {
      if (!data.completed) return null;
      const tip = CONTEXTUAL_TIPS[tab];
      if (!tip || data.dismissedTips[tab]) return null;
      return tip;
    },
    dismissTip(tab) {
      if (!CONTEXTUAL_TIPS[tab]) return;
      data.dismissedTips[tab] = true;
      save();
    },
    hasDismissedTips() {
      return Object.keys(data.dismissedTips).length > 0;
    },
    resetTips() {
      data.dismissedTips = {};
      save();
    },
    resetAll() {
      data = { completed: false, dismissedTips: {} };
      save();
    }
  };
}

export function renderContextualTipHtml(ctx) {
  const { state, cloud, onboarding } = ctx;
  if (!cloud.isApprovedOrAdmin() || !onboarding) return '';
  const tip = onboarding.getContextualTip(state.tab);
  if (!tip) return '';
  const wide = state.tab === 'hymns';
  return `
    <div class="coach-tip no-print ${wide ? 'coach-tip-wide' : ''}" role="note" aria-label="화면 안내">
      <div class="coach-tip-body">
        <span class="coach-tip-icon" aria-hidden="true">${icon('help', 18)}</span>
        <span>${esc(tip.text)}</span>
      </div>
      <button type="button" class="btn btn-sm coach-tip-dismiss" id="btn-dismiss-coach-tip" data-tip-tab="${esc(tip.tab)}">
        이해했어요
      </button>
    </div>
  `;
}

export function mountContextualTip(ctx) {
  const { onboarding, render } = ctx;
  const btn = document.getElementById('btn-dismiss-coach-tip');
  if (!btn || !onboarding) return;
  btn.onclick = () => {
    onboarding.dismissTip(btn.dataset.tipTab);
    render();
  };
}

let autoOpenedInSession = false;

export function resetOnboardingSessionFlag() {
  autoOpenedInSession = false;
}

export function maybeAutoOpenOnboarding(ctx) {
  const { cloud, onboarding } = ctx;
  if (autoOpenedInSession || !cloud.isApprovedOrAdmin() || !onboarding?.shouldAutoOpen()) return;
  const modal = document.getElementById('modal-container');
  if (!modal || modal.innerHTML.trim()) return;
  autoOpenedInSession = true;
  openOnboardingModal(ctx, { startStep: 0 });
}

function nearestPresetSize(fontSize) {
  let best = SENIOR_FONT_PRESETS[0].size;
  let minDiff = Infinity;
  for (const p of SENIOR_FONT_PRESETS) {
    const diff = Math.abs(p.size - Number(fontSize || 17));
    if (diff < minDiff) {
      minDiff = diff;
      best = p.size;
    }
  }
  return best;
}

export function openOnboardingModal(ctx, { startStep = 0 } = {}) {
  const { state, onboarding, applyThemeAndFont, navigateTo, render } = ctx;
  const container = document.getElementById('modal-container');
  if (!container || !onboarding) return;

  const TOTAL_STEPS = 3;
  let step = Math.max(0, Math.min(TOTAL_STEPS - 1, startStep));

  const finish = (targetTab = null) => {
    onboarding.markCompleted();
    container.innerHTML = '';
    if (targetTab) {
      navigateTo({ tab: targetTab });
    } else {
      render();
    }
  };

  const draw = () => {
    const activeSize = nearestPresetSize(state.fontSize);

    let bodyHtml = '';
    if (step === 0) {
      bodyHtml = `
        <div class="stack-md">
          <p class="onb-lead">눈이 편한 글자 크기를 먼저 골라 보세요.<br/>누르면 화면에 바로 적용됩니다.</p>
          <div class="onb-font-grid" role="group" aria-label="글자 크기 선택">
            ${SENIOR_FONT_PRESETS.map(
              (p) => `
                <button
                  type="button"
                  class="onb-font-btn ${activeSize === p.size ? 'active' : ''}"
                  data-onb-size="${p.size}"
                >
                  <span class="onb-font-sample" style="font-size:${p.size}px;">가나다</span>
                  <span class="onb-font-label">${esc(p.label)}${p.badge ? ` <em>${esc(p.badge)}</em>` : ''}</span>
                </button>`
            ).join('')}
          </div>
          <div class="onb-preview">
            <div class="scripture-font" style="font-size:${state.fontSize}px;">
              “여호와는 나의 목자시니 내가 부족함이 없으리로다”
            </div>
            <div class="soft" style="font-size:13px;margin-top:6px;">시편 23:1 · 현재 ${state.fontSize}px</div>
          </div>
        </div>
      `;
    } else if (step === 1) {
      const items = [
        ['book', '성경', '66권 성경을 읽고, 구절을 눌러 형광펜·메모를 남깁니다.'],
        ['scroll', '예배', '가정·명절·추모 예배 순서지를 골라 바로 엽니다.'],
        ['music', '찬송', '장수·제목으로 찾고 찬송가공회 유튜브로 바로 듣습니다.'],
        ['bookmark', '북마크', '저장한 말씀·찬송·순서지를 한곳에 모아 봅니다.']
      ];
      bodyHtml = `
        <div class="stack-sm">
          <p class="onb-lead">화면 아래(또는 위) 메뉴에서 원하는 곳을 눌러 바로 이동할 수 있어요.</p>
          <div class="onb-feature-list">
            ${items
              .map(
                ([ic, title, desc]) => `
                  <div class="onb-feature-item">
                    <span class="onb-feature-icon" aria-hidden="true">${icon(ic, 20)}</span>
                    <div>
                      <strong>${esc(title)}</strong>
                      <p>${esc(desc)}</p>
                    </div>
                  </div>`
              )
              .join('')}
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="stack-md">
          <p class="onb-lead">잘못 눌러도 걱정하지 않으셔도 됩니다. 언제든 쉽게 되돌아올 수 있어요.</p>
          <div class="onb-reassure-list">
            <div class="onb-reassure-row">
              <span class="onb-key">말씀25</span>
              <span>왼쪽 위 제목을 누르면 언제든 첫 화면으로 돌아옵니다.</span>
            </div>
            <div class="onb-reassure-row">
              <span class="onb-key">?</span>
              <span>오른쪽 위 물음표 버튼을 누르면 이 안내를 다시 볼 수 있어요.</span>
            </div>
            <div class="onb-reassure-row">
              <span class="onb-key">A- / A+</span>
              <span>읽는 중에도 글자 크기를 언제든 조절할 수 있습니다.</span>
            </div>
          </div>
          <div class="onb-quick-jumps">
            <button type="button" class="btn onb-jump-btn" data-onb-jump="worship">${icon('scroll', 16)} 예배 순서지 보기</button>
            <button type="button" class="btn onb-jump-btn" data-onb-jump="hymns">${icon('music', 16)} 찬송가 보기</button>
          </div>
          ${
            onboarding.hasDismissedTips()
              ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-onb-reset-tips" style="align-self:flex-start;">화면별 첫 방문 안내 다시 켜기</button>`
              : ''
          }
        </div>
      `;
    }

    const titles = ['환영합니다', '자주 쓰는 4가지 메뉴', '잘못 눌러도 괜찮아요'];

    container.innerHTML = `
      <div class="modal-backdrop" id="onb-modal-bg">
        <div class="modal-card onb-modal" role="dialog" aria-modal="true" aria-labelledby="onb-title">
          <div class="onb-head">
            <div class="onb-steps" aria-label="진행 단계 ${step + 1} / ${TOTAL_STEPS}">
              ${Array.from({ length: TOTAL_STEPS }, (_, i) => `<span class="onb-dot ${i === step ? 'active' : i < step ? 'done' : ''}"></span>`).join('')}
              <span class="onb-step-num">${step + 1} / ${TOTAL_STEPS}</span>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" id="btn-onb-skip">건너뛰기</button>
          </div>

          <h2 id="onb-title" class="onb-title">${titles[step]}</h2>
          ${bodyHtml}

          <div class="modal-foot between onb-foot">
            ${
              step > 0
                ? `<button type="button" class="btn onb-action-btn" id="btn-onb-prev">${icon('chevronLeft', 16)} 이전</button>`
                : '<span></span>'
            }
            ${
              step < TOTAL_STEPS - 1
                ? `<button type="button" class="btn btn-primary onb-action-btn" id="btn-onb-next">다음 ${icon('chevronRight', 16)}</button>`
                : `<button type="button" class="btn btn-primary onb-action-btn" id="btn-onb-start">오늘의 말씀 시작하기</button>`
            }
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-onb-skip').onclick = () => finish();
    container.querySelector('#onb-modal-bg').onclick = (e) => {
      if (e.target.id === 'onb-modal-bg') finish();
    };

    container.querySelectorAll('[data-onb-size]').forEach((el) => {
      el.onclick = () => {
        const size = parseInt(el.dataset.onbSize, 10);
        if (!Number.isInteger(size)) return;
        state.fontSize = size;
        applyThemeAndFont();
        draw();
      };
    });

    const prevBtn = container.querySelector('#btn-onb-prev');
    if (prevBtn) prevBtn.onclick = () => { step = Math.max(0, step - 1); draw(); };
    const nextBtn = container.querySelector('#btn-onb-next');
    if (nextBtn) nextBtn.onclick = () => { step = Math.min(TOTAL_STEPS - 1, step + 1); draw(); };
    const startBtn = container.querySelector('#btn-onb-start');
    if (startBtn) startBtn.onclick = () => finish('today');

    container.querySelectorAll('[data-onb-jump]').forEach((el) => {
      el.onclick = () => finish(el.dataset.onbJump);
    });

    const resetBtn = container.querySelector('#btn-onb-reset-tips');
    if (resetBtn) {
      resetBtn.onclick = () => {
        onboarding.resetTips();
        showToast('각 화면의 첫 방문 안내가 다시 켜졌습니다.');
        draw();
      };
    }
  };

  draw();
}
