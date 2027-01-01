/**
 * Standalone Google Sign-In Bridge for Android APK (RFC 8252 System Browser Flow)
 * Runs on https://rem-yh.cloud.run/apk-auth.html in the user's real Android Chrome
 * browser, obtains a Google ID/Access token via Firebase signInWithPopup, and
 * hands it back locally to the APK via malsseum25://auth#...
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const statusEl = document.getElementById('apk-auth-status');
const loginBtn = document.getElementById('btn-apk-google-login');
const returnLink = document.getElementById('btn-apk-return');

const params = new URLSearchParams(window.location.search);
const stateNonce = (params.get('state') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

function setStatus(text, isError = false) {
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.style.color = isError ? '#b91c1c' : '#52525b';
}

function buildDeepLink(credential) {
  const query = new URLSearchParams();
  if (credential?.idToken) query.set('id_token', credential.idToken);
  if (credential?.accessToken) query.set('access_token', credential.accessToken);
  if (stateNonce) query.set('state', stateNonce);
  return `malsseum25://auth?${query.toString()}`;
}

async function runGoogleLogin() {
  if (loginBtn) loginBtn.disabled = true;
  setStatus('Google 로그인 창을 여는 중...');
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(result);
    if (!cred?.idToken && !cred?.accessToken) {
      throw new Error('인증 토큰을 가져오지 못했습니다.');
    }
    const deepLink = buildDeepLink(cred);
    setStatus('로그인 완료! 말씀25 앱으로 돌아갑니다...');
    if (returnLink) {
      returnLink.href = deepLink;
      returnLink.style.display = 'inline-flex';
    }
    window.location.href = deepLink;
  } catch (err) {
    setStatus(err?.message || '로그인에 실패했습니다. 다시 시도해 주세요.', true);
    if (loginBtn) loginBtn.disabled = false;
  }
}

if (loginBtn) {
  loginBtn.onclick = () => runGoogleLogin();
}
