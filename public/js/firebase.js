/**
 * Firebase Web SDK initialization, Google Sign-In helper, and structured Firestore error handling.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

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

/**
 * Triggers Google Sign-In via signInWithPopup only (never signInWithRedirect).
 * Returns { user, needsExternalBrowser, errorCode, errorMessage }.
 */
export async function signInWithGoogle() {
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
