/**
 * Runtime & Platform Bridge (Web PWA + Android Capacitor APK)
 * - Resolves API endpoints (same-origin on web, Cloud Run origin when bundled inside Capacitor APK).
 * - Bridges optional native Capacitor plugins (App backButton, native SplitWebView) safely.
 */

export const DEFAULT_CLOUD_API_BASE = 'https://rem-yh.cloud.run';

export function isNativeCapacitor() {
  if (typeof window === 'undefined') return false;
  const cap = window.Capacitor;
  if (!cap) return false;
  if (typeof cap.isNativePlatform === 'function') return Boolean(cap.isNativePlatform());
  return cap.platform === 'android' || cap.platform === 'ios';
}

export function getCapacitorPlatform() {
  if (typeof window === 'undefined' || !window.Capacitor) return 'web';
  if (typeof window.Capacitor.getPlatform === 'function') return window.Capacitor.getPlatform();
  return window.Capacitor.platform || 'web';
}

export function getApiBaseUrl() {
  if (typeof window !== 'undefined') {
    if (window.__MALSSEUM_API_BASE__) return String(window.__MALSSEUM_API_BASE__).replace(/\/+$/, '');
    const meta = document?.querySelector?.('meta[name="malsseum-api-base"]')?.getAttribute('content');
    if (meta && /^https?:\/\//i.test(meta.trim())) return meta.trim().replace(/\/+$/, '');
    if (isNativeCapacitor() || window.location?.protocol === 'capacitor:' || window.location?.protocol === 'file:') {
      return DEFAULT_CLOUD_API_BASE;
    }
  }
  return '';
}

export function getApiUrl(pathname) {
  const clean = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const base = getApiBaseUrl();
  return base ? `${base}${clean}` : clean;
}

export function hasNativeSplitWebView() {
  return Boolean(isNativeCapacitor() && window.Capacitor?.Plugins?.SplitWebView);
}

export async function openNativeSplitWebView({ url, title, topOffsetPx = 56, bottomHeightPx = 76 }) {
  if (!hasNativeSplitWebView()) return false;
  try {
    await window.Capacitor.Plugins.SplitWebView.open({ url, title, topOffsetPx, bottomHeightPx });
    return true;
  } catch {
    return false;
  }
}

export async function updateNativeSplitWebViewBounds({ topOffsetPx = 56, bottomHeightPx = 76 }) {
  if (!hasNativeSplitWebView()) return false;
  try {
    await window.Capacitor.Plugins.SplitWebView.setBounds({ topOffsetPx, bottomHeightPx });
    return true;
  } catch {
    return false;
  }
}

export async function closeNativeSplitWebView() {
  if (!hasNativeSplitWebView()) return false;
  try {
    await window.Capacitor.Plugins.SplitWebView.close();
    return true;
  } catch {
    return false;
  }
}

export async function openNativeAuthBrowser(url) {
  if (!hasNativeSplitWebView()) return false;
  try {
    await window.Capacitor.Plugins.SplitWebView.openAuthBrowser({ url });
    return true;
  } catch {
    return false;
  }
}

export function syncNativeSystemBarTheme(dark) {
  if (!hasNativeSplitWebView() || typeof window.Capacitor.Plugins.SplitWebView.setSystemBarTheme !== 'function') {
    return;
  }
  Promise.resolve(window.Capacitor.Plugins.SplitWebView.setSystemBarTheme({ dark: Boolean(dark) })).catch(() => {});
}

export async function signInWithNativeGoogle(serverClientId) {
  if (!hasNativeSplitWebView() || typeof window.Capacitor.Plugins.SplitWebView.signInWithGoogle !== 'function') {
    return { idToken: null, unavailable: true };
  }
  try {
    const res = await window.Capacitor.Plugins.SplitWebView.signInWithGoogle({ serverClientId });
    return { idToken: res?.idToken || null, cancelled: false, errorCode: '', errorMessage: '' };
  } catch (err) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '');
    const cancelled = code === 'CANCELLED' || /cancel/i.test(code) || /cancel/i.test(msg);
    return { idToken: null, cancelled, errorCode: code, errorMessage: msg };
  }
}

export async function getInitialAppLaunchUrl() {
  if (!isNativeCapacitor()) return '';
  const appPlugin = window.Capacitor?.Plugins?.App;
  if (!appPlugin || typeof appPlugin.getLaunchUrl !== 'function') return '';
  try {
    const res = await appPlugin.getLaunchUrl();
    return String(res?.url || '');
  } catch {
    return '';
  }
}

export function registerNativeBackHandler(handler) {
  if (!isNativeCapacitor()) return () => {};
  const splitPlugin = window.Capacitor?.Plugins?.SplitWebView;
  const appPlugin = window.Capacitor?.Plugins?.App;
  const exitNativeApp = () => {
    if (typeof splitPlugin?.exitApp === 'function') splitPlugin.exitApp();
    else if (typeof appPlugin?.exitApp === 'function') appPlugin.exitApp();
  };
  let removed = false;
  if (splitPlugin && typeof splitPlugin.addListener === 'function') {
    const listenerPromise = splitPlugin.addListener('nativeBack', () => {
      if (removed) return;
      const handled = handler();
      if (!handled) exitNativeApp();
    });
    return () => {
      if (removed) return;
      removed = true;
      Promise.resolve(listenerPromise).then((handle) => handle?.remove?.()).catch(() => {});
    };
  }
  if (!appPlugin || typeof appPlugin.addListener !== 'function') return () => {};
  const listenerPromise = appPlugin.addListener('backButton', () => {
    if (removed) return;
    const handled = handler();
    if (!handled) exitNativeApp();
  });
  return () => {
    if (removed) return;
    removed = true;
    Promise.resolve(listenerPromise).then((handle) => handle?.remove?.()).catch(() => {});
  };
}

export function registerAppUrlOpenHandler(handler) {
  if (!isNativeCapacitor()) return () => {};
  const appPlugin = window.Capacitor?.Plugins?.App;
  if (!appPlugin || typeof appPlugin.addListener !== 'function') return () => {};
  let removed = false;
  const listenerPromise = appPlugin.addListener('appUrlOpen', (event) => {
    if (!removed && event?.url) handler(event.url);
  });
  return () => {
    if (removed) return;
    removed = true;
    Promise.resolve(listenerPromise).then((handle) => handle?.remove?.()).catch(() => {});
  };
}
