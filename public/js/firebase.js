/**
 * Firebase Web SDK initialization, Google Sign-In helper, and structured Firestore error handling.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getApiBaseUrl, isNativeCapacitor, openNativeAuthBrowser, registerAppUrlOpenHandler } from './runtime.js';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_EMAIL = 'gooodcheer@gmail.com';

export function isBootstrappedAdmin(user) {
  return Boolean(
    user &&
      typeof user.email === 'string' &&
      user.email.toLowerCase() === ADMIN_EMAIL &&
      user.emailVerified === true
  );
}

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
});

export function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email
        })) || []
    }
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStandaloneUrl() {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  return standaloneUrl;
}

/**
 * Redirects 127.0.0.1 -> localhost on load so Firebase Auth popup domains match.
 */
export function normalizeLocalhostIfNeeded() {
  if (typeof window === 'undefined') return false;
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return true;
  }
  return false;
}

export function isEmbeddedPreview() {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain'
]);

function generateNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

let activeNativeAuthReject = null;

function signInWithNativeBrowserBridge() {
  if (activeNativeAuthReject) {
    activeNativeAuthReject();
    activeNativeAuthReject = null;
  }
  return new Promise((resolve) => {
    const nonce = generateNonce();
    const apiBase = getApiBaseUrl() || 'https://rem-yh.cloud.run';
    const bridgeUrl = `${apiBase}/apk-auth.html?state=${encodeURIComponent(nonce)}`;
    let settled = false;
    let cleanup = () => {};
    let timeoutId = null;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      activeNativeAuthReject = null;
      resolve(payload);
    };

    activeNativeAuthReject = () => finish({ user: null, needsExternalBrowser: false });

    cleanup = registerAppUrlOpenHandler(async (incomingUrl) => {
      if (!String(incomingUrl || '').startsWith('malsseum25://auth')) return;
      const hashIdx = incomingUrl.indexOf('#');
      const frag = hashIdx >= 0 ? incomingUrl.slice(hashIdx + 1) : '';
      const params = new URLSearchParams(frag);
      if (params.get('state') !== nonce) return;
      const idToken = params.get('id_token') || null;
      const accessToken = params.get('access_token') || null;
      if (!idToken && !accessToken) {
        return finish({ user: null, needsExternalBrowser: false, errorMessage: '인증 토큰이 비어 있습니다.' });
      }
      try {
        const credential = GoogleAuthProvider.credential(idToken, accessToken);
        const result = await signInWithCredential(auth, credential);
        finish({ user: result.user, needsExternalBrowser: false });
      } catch (err) {
        finish({
          user: null,
          needsExternalBrowser: false,
          errorCode: err?.code || '',
          errorMessage: err?.message || 'Google 로그인 처리에 실패했습니다.'
        });
      }
    });

    timeoutId = setTimeout(() => {
      finish({ user: null, needsExternalBrowser: false, errorMessage: '로그인 시간이 초과되었습니다. 다시 시도해 주세요.' });
    }, 3 * 60 * 1000);

    openNativeAuthBrowser(bridgeUrl).then((ok) => {
      if (!ok) {
        finish({ user: null, needsExternalBrowser: false, errorMessage: '외부 브라우저를 열지 못했습니다.' });
      }
    });
  });
}

/**
 * Triggers Google Sign-In via system browser bridge on Capacitor APK,
 * or signInWithPopup on web browsers.
 * Returns { user, needsExternalBrowser, errorCode, errorMessage }.
 */
export async function signInWithGoogle() {
  if (isNativeCapacitor()) {
    return signInWithNativeBrowserBridge();
  }
  if (normalizeLocalhostIfNeeded()) {
    return { user: null, needsExternalBrowser: false };
  }
  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    return { user: result.user, needsExternalBrowser: false };
  } catch (err) {
    const code = err?.code || '';
    const needsExternalBrowser = isEmbeddedPreview() || POPUP_FALLBACK_CODES.has(code);
    return {
      user: null,
      needsExternalBrowser,
      errorCode: code,
      errorMessage: err?.message || 'Google 로그인에 실패했습니다.'
    };
  }
}

export async function signOutUser() {
  await signOut(auth);
}
