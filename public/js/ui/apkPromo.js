/**
 * Bottom Floating Android APK Install & QR Code Popup (Web Only)
 *
 * Shown on the Cloud Run web app so PC and mobile web visitors can scan the QR
 * code (or tap direct download) to install the storeless Android APK.
 * Automatically hidden inside the installed Capacitor Android APK.
 */

import { isNativeCapacitor } from '../runtime.js';
import { esc, icon } from './dom.js';

export const APK_RELEASE_PAGE_URL = 'https://github.com/goodcheer/malsseum25-bible/releases/latest';
export const APK_DIRECT_DOWNLOAD_URL =
  'https://github.com/goodcheer/malsseum25-bible/releases/latest/download/malsseum25-android.apk';
export const APK_QR_SVG_PATH = '/icons/apk-download-qr.svg';

const SESSION_DISMISS_KEY = 'bible25_apk_promo_session_v1';
const HIDE_UNTIL_KEY = 'bible25_apk_promo_hide_until_v1';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export function shouldShowApkPromo({
  isNative = isNativeCapacitor(),
  sessionStore = typeof window !== 'undefined' ? window.sessionStorage : null,
  localStore = typeof window !== 'undefined' ? window.localStorage : null,
  now = () => Date.now()
} = {}) {
  if (isNative) return false;
  try {
    if (sessionStore?.getItem?.(SESSION_DISMISS_KEY) === '1') return false;
    const hideUntil = Number(localStore?.getItem?.(HIDE_UNTIL_KEY) || 0);
    if (Number.isFinite(hideUntil) && hideUntil > now()) return false;
  } catch {
    // ignore storage access errors
  }
  return true;
}

function dismissForSession() {
  try {
    window.sessionStorage?.setItem(SESSION_DISMISS_KEY, '1');
  } catch {
    // ignore
  }
}

function snoozeSevenDays() {
  try {
    window.localStorage?.setItem(HIDE_UNTIL_KEY, String(Date.now() + SNOOZE_MS));
  } catch {
    // ignore
  }
}

function openLargeQrModal() {
  const modalRoot = document.getElementById('modal-container');
  if (!modalRoot) return;
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="apk-qr-modal-bg">
      <div class="modal apk-qr-modal" role="dialog" aria-modal="true" aria-label="Android APK 다운로드 QR 코드">
        <div class="between" style="width:100%;">
          <strong style="font-size:15px;">Android 앱(APK) 설치 QR</strong>
          <button type="button" class="icon-btn" id="btn-close-apk-qr" aria-label="닫기">${icon('close', 16)}</button>
        </div>
        <div class="apk-qr-large-frame">
          <img src="${esc(APK_QR_SVG_PATH)}" alt="말씀25 Android APK 다운로드 페이지 QR 코드" width="220" height="220" />
        </div>
        <p class="muted" style="font-size:13px;line-height:1.6;text-align:center;margin:0;">
          휴대폰 카메라로 QR을 찍으면 <strong>APK 다운로드 페이지</strong>로 바로 이동합니다.<br />
          설치하면 뒤로가기 제스처와 앱 내 성경·찬송 분할 보기가 더욱 편리하게 지원됩니다.
        </p>
        <div class="inline-row" style="width:100%;gap:8px;justify-content:center;flex-wrap:wrap;">
          <a class="btn btn-primary" href="${esc(APK_RELEASE_PAGE_URL)}" target="_blank" rel="noopener noreferrer">
            다운로드 페이지 열기 ${icon('external', 13)}
          </a>
          <a class="btn" href="${esc(APK_DIRECT_DOWNLOAD_URL)}" target="_blank" rel="noopener noreferrer">
            APK 바로 받기
          </a>
        </div>
      </div>
    </div>
  `;
  const close = () => {
    modalRoot.innerHTML = '';
  };
  const bg = document.getElementById('apk-qr-modal-bg');
  if (bg) bg.onclick = (e) => { if (e.target === bg) close(); };
  const closeBtn = document.getElementById('btn-close-apk-qr');
  if (closeBtn) closeBtn.onclick = close;
}

export function mountApkPromo() {
  const host = document.getElementById('apk-promo-root');
  if (!host) return;
  if (!shouldShowApkPromo()) {
    host.innerHTML = '';
    return;
  }

  host.innerHTML = `
    <aside class="apk-promo-card no-print" role="complementary" aria-label="Android 앱 설치 안내">
      <button type="button" class="apk-promo-qr-btn" id="btn-apk-promo-qr" title="QR 크게 보기" aria-label="QR 코드 크게 보기">
        <img src="${esc(APK_QR_SVG_PATH)}" alt="APK 다운로드 QR 코드" width="84" height="84" />
      </button>
      <div class="apk-promo-body">
        <div class="apk-promo-head">
          <strong class="apk-promo-title">APK 설치해서 편하게 사용하세요!</strong>
          <button type="button" class="icon-btn apk-promo-close" id="btn-apk-promo-close" aria-label="닫기">${icon('close', 14)}</button>
        </div>
        <p class="apk-promo-desc">QR을 찍으면 다운로드 페이지로 바로 이동합니다. 뒤로가기 제스처와 앱 내 분할 보기를 지원해요.</p>
        <div class="apk-promo-actions">
          <a class="btn btn-sm btn-primary" href="${esc(APK_RELEASE_PAGE_URL)}" target="_blank" rel="noopener noreferrer">
            다운로드 페이지 ${icon('external', 12)}
          </a>
          <a class="btn btn-sm btn-ghost" href="${esc(APK_DIRECT_DOWNLOAD_URL)}" target="_blank" rel="noopener noreferrer">
            APK 바로받기
          </a>
          <button type="button" class="apk-promo-snooze" id="btn-apk-promo-snooze">7일 숨기기</button>
        </div>
      </div>
    </aside>
  `;

  const qrBtn = document.getElementById('btn-apk-promo-qr');
  if (qrBtn) qrBtn.onclick = () => openLargeQrModal();

  const closeBtn = document.getElementById('btn-apk-promo-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      dismissForSession();
      host.innerHTML = '';
    };
  }

  const snoozeBtn = document.getElementById('btn-apk-promo-snooze');
  if (snoozeBtn) {
    snoozeBtn.onclick = () => {
      snoozeSevenDays();
      host.innerHTML = '';
    };
  }
}
