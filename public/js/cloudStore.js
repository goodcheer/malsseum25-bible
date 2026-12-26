/**
 * Firestore-backed RBAC & User Data Store:
 * - Roles:
 *   1. admin (관리자): bootstrapped exact email (gooodcheer@gmail.com, verified)
 *      - Manages user approvals (/users/{uid}), publishes shared Hapdong worship orders (/sharedWorshipOrders), and full app access.
 *   2. approved (승인된 사용자): users/{uid}.role == 'approved'
 *      - Full access to personal bookmarks, highlights, saved worshipOrders, and reading sharedWorshipOrders.
 *   3. pending / rejected (승인 대기 / 제한됨):
 *      - Can read public scripture/hymns/dictionary and submit/update their own approval request profile,
 *        but cannot read/write protected collections until approved by admin.
 */

import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db, handleFirestoreError, isBootstrappedAdmin, OperationType } from './firebase.js';
import { DEFAULT_TAGS, HIGHLIGHT_COLORS } from './bookmarks.js';
import { HAPDONG_DENOMINATION, verifyHapdongDenomination } from './worshipParser.js';
import { extractYoutubeVideoId, isValidYoutubeId } from './hymnCatalog.js';

export { DEFAULT_TAGS, HIGHLIGHT_COLORS };

const VALID_COLORS = new Set(HIGHLIGHT_COLORS.map((c) => c.id));
const VALID_BM_TYPES = new Set(['bible', 'devotional', 'hymn', 'dictionary', 'worship']);
const VALID_WORSHIP_CATS = new Set(['추도예배', '명절예배', '주일예배', '감사예배', '특별예배', '가정예배']);
const VALID_MANAGED_ROLES = new Set(['pending', 'approved', 'rejected']);

function normalizeRefKey(refKey) {
  return String(refKey || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 90);
}

function makeUidDocId(ownerId, refKey) {
  return `${ownerId}_${normalizeRefKey(refKey)}`;
}

function normalizeUrlScheme(raw) {
  const trimmed = String(raw || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed.replace(/^https?:\/\//i, (m) => m.toLowerCase()).slice(0, 500);
}

export class CloudUserStore {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.user = null;
    this.userProfile = null;
    this.profileLoaded = false;
    this.authReady = false;

    this.bookmarks = [];
    this.highlights = {};
    this.savedOrders = [];
    this.sharedOrders = [];
    this.hymnLinks = {};
    this.allUsers = [];

    this._profileUnsub = null;
    this._protectedUnsubs = [];
    this._adminUnsub = null;
    this._protectedAttachedForUid = null;
    this._creatingProfile = false;
    this.lastError = null;
  }

  isAdmin() {
    return isBootstrappedAdmin(this.user);
  }

  getRole() {
    if (!this.user) return 'guest';
    if (this.isAdmin()) return 'admin';
    return this.userProfile?.role || 'pending';
  }

  isApprovedOrAdmin() {
    if (!this.user) return false;
    if (this.isAdmin()) return true;
    return this.userProfile?.role === 'approved';
  }

  getRoleLabel(role = this.getRole()) {
    if (role === 'admin') return '관리자';
    if (role === 'approved') return '승인된 사용자';
    if (role === 'rejected') return '승인 거절됨';
    if (role === 'pending') return '승인 대기 중';
    return '방문자';
  }

  startAuthListener() {
    return onAuthStateChanged(auth, (user) => {
      this._clearAllListeners();
      this.user = user;
      this.userProfile = null;
      this.profileLoaded = false;
      this.authReady = true;
      this.lastError = null;
      this.bookmarks = [];
      this.highlights = {};
      this.savedOrders = [];
      this.sharedOrders = [];
      this.hymnLinks = {};
      this.allUsers = [];

      if (!user) {
        this.onUpdate?.();
        return;
      }

      const userDocRef = doc(db, 'users', user.uid);
      this._profileUnsub = onSnapshot(
        userDocRef,
        async (snap) => {
          if (!snap.exists()) {
            this.profileLoaded = true;
            this.userProfile = null;
            await this._ensureUserProfile(user);
            return;
          }
          this.userProfile = { id: snap.id, ...snap.data() };
          this.profileLoaded = true;
          this._syncProtectedListeners();
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '사용자 권한 정보를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      );

      if (this.isAdmin()) {
        this._attachAdminUserList();
        this._syncProtectedListeners();
      }

      this.onUpdate?.();
    });
  }

  async _ensureUserProfile(user) {
    if (this._creatingProfile || !user?.uid || !user?.email) return;
    this._creatingProfile = true;
    const now = new Date().toISOString();
    const isAdmin = isBootstrappedAdmin(user);
    const payload = {
      uid: user.uid,
      email: String(user.email).trim().slice(0, 320),
      displayName: String(user.displayName || user.email.split('@')[0] || '성도').trim().slice(0, 80) || '성도',
      churchName: '',
      requestNote: '',
      role: isAdmin ? 'admin' : 'pending',
      approvedBy: isAdmin ? String(user.email).slice(0, 128) : '',
      approvedAt: isAdmin ? now : '',
      createdAt: now,
      updatedAt: now
    };
    try {
      await setDoc(doc(db, 'users', user.uid), payload);
    } catch (err) {
      this.lastError = err?.message || '사용자 프로필 등록 중 오류가 발생했습니다.';
      this.onUpdate?.();
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
    } finally {
      this._creatingProfile = false;
    }
  }

  _attachAdminUserList() {
    if (this._adminUnsub || !this.isAdmin()) return;
    this._adminUnsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        this.allUsers = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const rank = { pending: 0, approved: 1, admin: 2, rejected: 3 };
            const ra = rank[a.role] ?? 4;
            const rb = rank[b.role] ?? 4;
            if (ra !== rb) return ra - rb;
            return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
          });
        this.onUpdate?.();
      },
      (err) => {
        this.lastError = err?.message || '사용자 목록을 불러오지 못했습니다.';
        this.onUpdate?.();
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );
  }

  _syncProtectedListeners() {
    if (!this.user || !this.isApprovedOrAdmin()) {
      this._clearProtectedListeners();
      this.bookmarks = [];
      this.highlights = {};
      this.savedOrders = [];
      this.sharedOrders = [];
      this.hymnLinks = {};
      return;
    }

    if (this._protectedAttachedForUid === this.user.uid) return;
    this._clearProtectedListeners();
    this._protectedAttachedForUid = this.user.uid;

    const uid = this.user.uid;
    const bmQuery = query(collection(db, 'bookmarks'), where('ownerId', '==', uid));
    const hlQuery = query(collection(db, 'highlights'), where('ownerId', '==', uid));
    const ordQuery = query(collection(db, 'worshipOrders'), where('ownerId', '==', uid));
    const sharedOrdQuery = collection(db, 'sharedWorshipOrders');
    const hymnLinksQuery = collection(db, 'hymnLinks');

    this._protectedUnsubs.push(
      onSnapshot(
        bmQuery,
        (snap) => {
          this.bookmarks = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '북마크를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'bookmarks');
        }
      )
    );

    this._protectedUnsubs.push(
      onSnapshot(
        hlQuery,
        (snap) => {
          const map = {};
          for (const d of snap.docs) {
            const data = d.data();
            if (data.refKey && data.color) map[data.refKey] = data.color;
          }
          this.highlights = map;
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '형광펜을 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'highlights');
        }
      )
    );

    this._protectedUnsubs.push(
      onSnapshot(
        ordQuery,
        (snap) => {
          this.savedOrders = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.updatedAt || b.syncedAt || '').localeCompare(String(a.updatedAt || a.syncedAt || '')));
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '개인 예배순서지를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'worshipOrders');
        }
      )
    );

    this._protectedUnsubs.push(
      onSnapshot(
        sharedOrdQuery,
        (snap) => {
          this.sharedOrders = snap.docs
            .map((d) => ({ id: d.id, isShared: true, ...d.data() }))
            .sort((a, b) => String(b.updatedAt || b.syncedAt || '').localeCompare(String(a.updatedAt || a.syncedAt || '')));
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '교회 공용 예배순서지를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'sharedWorshipOrders');
        }
      )
    );

    this._protectedUnsubs.push(
      onSnapshot(
        hymnLinksQuery,
        (snap) => {
          const map = {};
          for (const d of snap.docs) {
            const data = d.data();
            const num = Number(data?.hymnNumber);
            if (Number.isInteger(num) && num >= 1 && num <= 645 && isValidYoutubeId(data?.youtubeId)) {
              map[num] = { id: d.id, ...data };
            }
          }
          this.hymnLinks = map;
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '공식 찬송가 영상 링크를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'hymnLinks');
        }
      )
    );
  }

  _clearProtectedListeners() {
    for (const u of this._protectedUnsubs) {
      try { u(); } catch { /* ignore */ }
    }
    this._protectedUnsubs = [];
    this._protectedAttachedForUid = null;
  }

  _clearAllListeners() {
    if (this._profileUnsub) {
      try { this._profileUnsub(); } catch { /* ignore */ }
      this._profileUnsub = null;
    }
    if (this._adminUnsub) {
      try { this._adminUnsub(); } catch { /* ignore */ }
      this._adminUnsub = null;
    }
    this._clearProtectedListeners();
  }

  /* ==================== USER PROFILE & ADMIN APPROVAL ACTIONS ==================== */
  async updateOwnApprovalRequest({ displayName, churchName, requestNote }) {
    const u = auth.currentUser;
    if (!u || !this.userProfile) throw new Error('AUTH_REQUIRED');
    const path = `users/${u.uid}`;
    const payload = {
      displayName: String(displayName || this.userProfile.displayName || '성도').trim().slice(0, 80) || '성도',
      churchName: String(churchName || '').trim().slice(0, 100),
      requestNote: String(requestNote || '').trim().slice(0, 300),
      updatedAt: new Date().toISOString()
    };
    try {
      await updateDoc(doc(db, 'users', u.uid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async setUserRole(targetUid, newRole) {
    if (!this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    if (!VALID_MANAGED_ROLES.has(newRole)) throw new Error('INVALID_ROLE');
    const adminEmail = String(auth.currentUser?.email || '').slice(0, 128);
    const now = new Date().toISOString();
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role: newRole,
        approvedBy: adminEmail,
        approvedAt: now,
        updatedAt: now
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async deleteUserRecord(targetUid) {
    if (!this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    if (targetUid === auth.currentUser?.uid) throw new Error('CANNOT_DELETE_SELF');
    const path = `users/${targetUid}`;
    try {
      await deleteDoc(doc(db, 'users', targetUid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  /* ==================== BOOKMARKS & HIGHLIGHTS ==================== */
  listBookmarks() {
    return [...this.bookmarks];
  }

  isBookmarked(refKey) {
    const k = normalizeRefKey(refKey);
    return this.bookmarks.some((b) => b.refKey === k);
  }

  getBookmarkByRefKey(refKey) {
    const k = normalizeRefKey(refKey);
    return this.bookmarks.find((b) => b.refKey === k) || null;
  }

  getHighlight(refKey) {
    return this.highlights[normalizeRefKey(refKey)] || null;
  }

  allTags() {
    const set = new Set(DEFAULT_TAGS);
    for (const b of this.bookmarks) {
      for (const t of b.tags || []) set.add(t);
    }
    return Array.from(set);
  }

  async saveBookmark(entry) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');

    const safeRefKey = normalizeRefKey(entry.refKey);
    if (!safeRefKey) throw new Error('INVALID_REF_KEY');
    const existing = this.getBookmarkByRefKey(safeRefKey);
    const docId = makeUidDocId(u.uid, safeRefKey);
    const now = new Date().toISOString();

    const tags = Array.isArray(entry.tags)
      ? [...new Set(entry.tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean))].slice(0, 10)
      : ['위로'];
    const color = VALID_COLORS.has(entry.color) ? entry.color : 'yellow';
    const type = VALID_BM_TYPES.has(entry.type) ? entry.type : 'bible';

    const payload = {
      ownerId: u.uid,
      refKey: safeRefKey,
      type,
      title: String(entry.title || '말씀 북마크').trim().slice(0, 200) || '말씀 북마크',
      content: String(entry.content || '').trim().slice(0, 2000),
      tags,
      note: String(entry.note || '').trim().slice(0, 2000),
      color,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    if (entry.chapterKey) payload.chapterKey = String(entry.chapterKey).slice(0, 32);
    const parsedVerse = Number.isFinite(Number(entry.verse)) ? Math.trunc(Number(entry.verse)) : null;
    if (parsedVerse && parsedVerse >= 1 && parsedVerse <= 200) payload.verse = parsedVerse;

    const path = `bookmarks/${docId}`;
    try {
      await setDoc(doc(db, 'bookmarks', docId), payload);
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }

    if (type === 'bible' && payload.chapterKey && typeof payload.verse === 'number') {
      await this.setHighlight(safeRefKey, payload.chapterKey, payload.verse, color);
    }
    return { id: docId, ...payload };
  }

  async removeBookmark(refKey) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');
    const safeRefKey = normalizeRefKey(refKey);
    if (!this.isBookmarked(safeRefKey)) return;
    const docId = makeUidDocId(u.uid, safeRefKey);
    const path = `bookmarks/${docId}`;
    try {
      await deleteDoc(doc(db, 'bookmarks', docId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async setHighlight(refKey, chapterKey, verse, colorId) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');
    const safeRefKey = normalizeRefKey(refKey);
    if (!safeRefKey) return;
    const docId = makeUidDocId(u.uid, safeRefKey);
    const path = `highlights/${docId}`;

    if (!colorId) {
      if (!this.highlights[safeRefKey]) return;
      try {
        await deleteDoc(doc(db, 'highlights', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      return;
    }

    const intVerse = Math.max(1, Math.min(200, Math.trunc(Number(verse) || 1)));
    const payload = {
      ownerId: u.uid,
      refKey: safeRefKey,
      chapterKey: String(chapterKey || '').slice(0, 32) || 'psa:23',
      verse: intVerse,
      color: VALID_COLORS.has(colorId) ? colorId : 'yellow',
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, 'highlights', docId), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  /* ==================== WORSHIP ORDERS (PERSONAL & ADMIN SHARED) ==================== */
  _buildVerifiedOrderPayload(order, u, existingDoc = null) {
    const alreadyVerified =
      order.denomination === HAPDONG_DENOMINATION && order.denominationVerified === true;
    const verification = alreadyVerified
      ? {
          verified: true,
          denomination: HAPDONG_DENOMINATION,
          evidence: order.verificationEvidence || '대한예수교장로회(합동) 교단 검증 완료'
        }
      : verifyHapdongDenomination({
          rawText: (order.steps || []).map((s) => `${s.title || ''} ${s.content || ''}`).join('\n'),
          url: order.sourceUrl || '',
          title: order.title || '',
          sourceName: order.sourceName || ''
        });

    if (!verification.verified) {
      const err = new Error(verification.reason);
      err.code = verification.code;
      throw err;
    }

    const now = new Date().toISOString();
    const meta = order.meta || {};
    const rawSteps =
      Array.isArray(order.steps) && order.steps.length > 0
        ? order.steps
        : [{ order: 1, type: '묵도', title: '묵도', leader: '다같이', content: '예배를 시작합니다.' }];

    const steps = rawSteps.slice(0, 15).map((s, i) => {
      const cleanStep = {
        order: Math.max(1, Math.min(15, Math.trunc(Number(s.order) || i + 1))),
        type: String(s.type || '순서').trim().slice(0, 40) || '순서',
        title: String(s.title || '순서').trim().slice(0, 180) || '순서',
        leader: String(s.leader || '다같이').trim().slice(0, 80) || '다같이',
        content: String(s.content || '').slice(0, 3000)
      };
      if (s.bibleRef && s.bibleRef.chapterKey) {
        cleanStep.bibleRef = {
          chapterKey: String(s.bibleRef.chapterKey).slice(0, 32),
          label: String(s.bibleRef.label || s.bibleRef.chapterKey).slice(0, 80)
        };
      }
      const parsedHymn = Number.isFinite(Number(s.hymnNumber)) ? Math.trunc(Number(s.hymnNumber)) : null;
      if (parsedHymn && parsedHymn >= 1 && parsedHymn <= 645) {
        cleanStep.hymnNumber = parsedHymn;
      }
      return cleanStep;
    });

    const safeUrl = existingDoc
      ? normalizeUrlScheme(existingDoc.sourceUrl || '')
      : normalizeUrlScheme(order.sourceUrl || '');
    const safeCat = VALID_WORSHIP_CATS.has(order.category) ? order.category : '가정예배';

    return {
      ownerId: existingDoc ? existingDoc.ownerId : u.uid,
      category: safeCat,
      title: String(order.title || '예배순서지').trim().slice(0, 200) || '예배순서지',
      subtitle: String(order.subtitle || '').slice(0, 300),
      sourceName: existingDoc
        ? existingDoc.sourceName
        : String(order.sourceName || '대한예수교장로회(합동)').trim().slice(0, 120) || '대한예수교장로회(합동)',
      sourceUrl: safeUrl,
      denomination: HAPDONG_DENOMINATION,
      denominationVerified: true,
      verificationEvidence: existingDoc
        ? existingDoc.verificationEvidence
        : String(verification.evidence || '대한예수교장로회(합동) 검증 완료').slice(0, 200),
      isLiveFetched: existingDoc ? Boolean(existingDoc.isLiveFetched) : Boolean(order.isLiveFetched),
      meta: {
        honoree: String(meta.honoree || '').slice(0, 120),
        occasion: String(meta.occasion || '').slice(0, 120),
        leader: String(meta.leader || '').slice(0, 120),
        prayerPerson: String(meta.prayerPerson || '').slice(0, 120),
        date: String(meta.date || '').slice(0, 40)
      },
      steps,
      syncedAt: existingDoc ? existingDoc.syncedAt : String(order.syncedAt || now).slice(0, 64),
      updatedAt: now
    };
  }

  async saveWorshipOrder(order) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');

    const existingOwned =
      !order.isShared && order.ownerId === u.uid && order.id && String(order.id).startsWith(`${u.uid}_`)
        ? this.savedOrders.find((o) => o.id === order.id)
        : null;
    const docId = existingOwned ? existingOwned.id : `${u.uid}_${Date.now()}`;
    const payload = this._buildVerifiedOrderPayload(order, u, existingOwned);

    const path = `worshipOrders/${docId}`;
    try {
      await setDoc(doc(db, 'worshipOrders', docId), payload);
    } catch (err) {
      handleFirestoreError(err, existingOwned ? OperationType.UPDATE : OperationType.CREATE, path);
    }
    return { id: docId, ...payload };
  }

  async deleteWorshipOrder(orderId) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');
    if (!this.savedOrders.some((o) => o.id === orderId)) return;
    const path = `worshipOrders/${orderId}`;
    try {
      await deleteDoc(doc(db, 'worshipOrders', orderId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async publishSharedWorshipOrder(order) {
    const u = auth.currentUser;
    if (!u || !this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    const existingShared =
      order.isShared && order.id ? this.sharedOrders.find((o) => o.id === order.id) : null;
    const docId = existingShared ? existingShared.id : `shared_${Date.now()}`;
    const payload = this._buildVerifiedOrderPayload(order, u, existingShared);

    const path = `sharedWorshipOrders/${docId}`;
    try {
      await setDoc(doc(db, 'sharedWorshipOrders', docId), payload);
    } catch (err) {
      handleFirestoreError(err, existingShared ? OperationType.UPDATE : OperationType.CREATE, path);
    }
    return { id: docId, isShared: true, ...payload };
  }

  async deleteSharedWorshipOrder(orderId) {
    if (!this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    if (!this.sharedOrders.some((o) => o.id === orderId)) return;
    const path = `sharedWorshipOrders/${orderId}`;
    try {
      await deleteDoc(doc(db, 'sharedWorshipOrders', orderId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  /* ==================== ADMIN-CURATED HYMN YOUTUBE LINKS ==================== */
  getHymnLink(hymnNumber) {
    const n = Number(hymnNumber);
    if (!Number.isInteger(n) || n < 1 || n > 645) return null;
    return this.hymnLinks[n] || null;
  }

  getHymnLinkCount() {
    return Object.keys(this.hymnLinks).length;
  }

  async saveHymnLink({ hymnNumber, youtubeUrlOrId, videoTitle = '', channelName, licenseNote }) {
    const u = auth.currentUser;
    if (!u || !this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    const n = Number(hymnNumber);
    if (!Number.isInteger(n) || n < 1 || n > 645) throw new Error('INVALID_HYMN_NUMBER');
    const youtubeId = extractYoutubeVideoId(youtubeUrlOrId);
    if (!youtubeId) throw new Error('INVALID_YOUTUBE_URL');

    const safeChannel = String(channelName || '').trim().slice(0, 100);
    const safeLicense = String(licenseNote || '').trim().slice(0, 240);
    if (!safeChannel) throw new Error('CHANNEL_REQUIRED');
    if (!safeLicense) throw new Error('LICENSE_NOTE_REQUIRED');

    const docId = String(n);
    const existing = this.hymnLinks[n] || null;
    const payload = {
      hymnNumber: n,
      youtubeId,
      videoTitle: String(videoTitle || '').trim().slice(0, 160),
      channelName: safeChannel,
      licenseNote: safeLicense,
      updatedBy: String(u.email || '').trim().slice(0, 128),
      updatedAt: new Date().toISOString()
    };

    const path = `hymnLinks/${docId}`;
    try {
      await setDoc(doc(db, 'hymnLinks', docId), payload);
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
    return { id: docId, ...payload };
  }

  async deleteHymnLink(hymnNumber) {
    if (!this.isAdmin()) throw new Error('ADMIN_REQUIRED');
    const n = Number(hymnNumber);
    if (!Number.isInteger(n) || n < 1 || n > 645) return;
    if (!this.hymnLinks[n]) return;
    const docId = String(n);
    const path = `hymnLinks/${docId}`;
    try {
      await deleteDoc(doc(db, 'hymnLinks', docId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  exportJSON() {
    return JSON.stringify(
      {
        bookmarks: this.bookmarks,
        highlights: this.highlights
      },
      null,
      2
    );
  }

  async importJSON(jsonStr) {
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');
    const parsed = JSON.parse(jsonStr);
    let count = 0;
    if (Array.isArray(parsed.bookmarks)) {
      for (const b of parsed.bookmarks.slice(0, 100)) {
        if (b && b.refKey && b.title) {
          await this.saveBookmark(b);
          count++;
        }
      }
    }
    return count;
  }
}
