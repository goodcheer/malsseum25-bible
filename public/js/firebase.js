/**
 * Firebase Web SDK initialization, Google Sign-In helper, and structured Firestore error handling.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  getApiBaseUrl, getInitialAppLaunchUrl, isNativeCapacitor, openNativeAuthBrowser,
  registerAppUrlOpenHandler, signInWithNativeGoogle
} from './runtime.js';

export const GOOGLE_WEB_CLIENT_ID = '186597823427-j551qsk1afti52grlspledgkcd0ij2k7.apps.googleusercontent.com';
const NATIVE_NONCE_KEY = 'bible25_apk_auth_nonce_v1';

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

function savePendingNonce(nonce) {
  try { window.localStorage?.setItem(NATIVE_NONCE_KEY, nonce); } catch { /* ignore */ }
}

function readPendingNonce() {
  try { return window.localStorage?.getItem(NATIVE_NONCE_KEY) || ''; } catch { return ''; }
}

function clearPendingNonce() {
  try { window.localStorage?.removeItem(NATIVE_NONCE_KEY); } catch { /* ignore */ }
}

function parseAuthDeepLinkParams(incomingUrl) {
  const raw = String(incomingUrl || '');
  if (!raw.startsWith('malsseum25://auth')) return null;
  const qIdx = raw.indexOf('?');
  const hIdx = raw.indexOf('#');
  const queryStr = qIdx >= 0 ? raw.slice(qIdx + 1, hIdx >= 0 && hIdx > qIdx ? hIdx : undefined) : '';
  const hashStr = hIdx >= 0 ? raw.slice(hIdx + 1) : '';
  const merged = new URLSearchParams(queryStr);
  for (const [k, v] of new URLSearchParams(hashStr)) {
    if (!merged.has(k)) merged.set(k, v);
  }
  return merged;
}

let pendingBridgeResolver = null;
let lastHandledDeepLink = '';

async function handleIncomingAuthDeepLink(incomingUrl, onComplete = null) {
  if (!incomingUrl || incomingUrl === lastHandledDeepLink) return;
  const params = parseAuthDeepLinkParams(incomingUrl);
  if (!params) return;

  const expectedNonce = readPendingNonce();
  const returnedState = params.get('state') || '';
  if (expectedNonce && returnedState !== expectedNonce) return;

  lastHandledDeepLink = incomingUrl;
  clearPendingNonce();

  const notify = (payload) => {
    if (pendingBridgeResolver) pendingBridgeResolver(payload);
    else onComplete?.(payload);
  };

  const idToken = params.get('id_token') || null;
  const accessToken = params.get('access_token') || null;
  if (!idToken && !accessToken) {
    notify({ user: null, needsExternalBrowser: false, errorMessage: '인증 토큰을 받지 못했습니다.' });
    return;
  }
  try {
    const credential = GoogleAuthProvider.credential(idToken, accessToken);
    const result = await signInWithCredential(auth, credential);
    notify({ user: result.user, needsExternalBrowser: false });
  } catch (err) {
    notify({
      user: null,
      needsExternalBrowser: false,
      errorCode: err?.code || '',
      errorMessage: err?.message || 'Google 로그인 처리에 실패했습니다.'
    });
  }
}

export function initNativeAuthCallbackListener(onComplete) {
  if (!isNativeCapacitor()) return () => {};
  const unsub = registerAppUrlOpenHandler((url) => {
    handleIncomingAuthDeepLink(url, onComplete);
  });
  getInitialAppLaunchUrl().then((url) => {
    if (url) handleIncomingAuthDeepLink(url, onComplete);
  });
  return unsub;
}

function signInWithNativeBrowserBridge() {
  return new Promise((resolve) => {
    const nonce = generateNonce();
    savePendingNonce(nonce);
    const apiBase = getApiBaseUrl() || 'https://rem-yh.cloud.run';
    const bridgeUrl = `${apiBase}/apk-auth.html?state=${encodeURIComponent(nonce)}`;
    let settled = false;
    let timeoutId = null;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (pendingBridgeResolver === finish) pendingBridgeResolver = null;
      resolve(payload);
    };

    pendingBridgeResolver = finish;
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
 * Triggers Google Sign-In:
 * - On Android Capacitor APK: uses native in-app Android Credential Manager (no external browser),
 *   falling back to system browser bridge only if native sign-in is unavailable on the device.
 * - On Web browsers: uses standard Firebase signInWithPopup.
 */
export async function signInWithGoogle() {
  if (isNativeCapacitor()) {
    const nativeRes = await signInWithNativeGoogle(GOOGLE_WEB_CLIENT_ID);
    if (nativeRes.idToken) {
      try {
        const cred = GoogleAuthProvider.credential(nativeRes.idToken);
        const result = await signInWithCredential(auth, cred);
        return { user: result.user, needsExternalBrowser: false };
      } catch (err) {
        return {
          user: null,
          needsExternalBrowser: false,
          errorCode: err?.code || '',
          errorMessage: err?.message || 'Google 로그인 처리에 실패했습니다.'
        };
      }
    }
    if (nativeRes.cancelled) {
      return { user: null, needsExternalBrowser: false };
    }
    // Fallback to system browser bridge if Credential Manager failed (e.g. Play Services unavailable)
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
