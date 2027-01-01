/**
 * Firestore-backed RBAC & User Data Store:
 * - Roles:
 *   1. admin (관리자): bootstrapped exact email (gooodcheer@gmail.com, verified)
 *      - Manages user approvals (/users/{uid}), curates hymn video links (/hymnLinks), and full app access.
 *   2. approved (승인된 사용자): users/{uid}.role == 'approved'
 *      - Full access to personal bookmarks (including worship-order link bookmarks), highlights, and reading hymnLinks.
 *   3. pending / rejected (승인 대기 / 제한됨):
 *      - Can read public scripture/hymns/worship directory and submit/update their own approval request profile,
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
import {
  DEFAULT_TAGS,
  HIGHLIGHT_COLORS,
  exportBookmarksPayload,
  sanitizeImportedBookmark
} from './bookmarks.js';
import { extractYoutubeVideoId, isValidYoutubeId } from './hymnCatalog.js';

export { DEFAULT_TAGS, HIGHLIGHT_COLORS };

const VALID_COLORS = new Set(HIGHLIGHT_COLORS.map((c) => c.id));
const VALID_BM_TYPES = new Set(['bible', 'devotional', 'hymn', 'dictionary', 'worship']);
const VALID_MANAGED_ROLES = new Set(['pending', 'approved', 'rejected']);

function normalizeRefKey(refKey) {
  return String(refKey || '').replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 90);
}

function makeUidDocId(ownerId, refKey) {
  return `${ownerId}_${normalizeRefKey(refKey)}`;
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
    this.hymnLinks = {};
    this.familySessions = [];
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
      this.hymnLinks = {};
      this.familySessions = [];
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
      this.hymnLinks = {};
      this.familySessions = [];
      return;
    }

    if (this._protectedAttachedForUid === this.user.uid) return;
    this._clearProtectedListeners();
    this._protectedAttachedForUid = this.user.uid;

    const uid = this.user.uid;
    const bmQuery = query(collection(db, 'bookmarks'), where('ownerId', '==', uid));
    const hlQuery = query(collection(db, 'highlights'), where('ownerId', '==', uid));
    const hymnLinksQuery = collection(db, 'hymnLinks');
    const familySessionsQuery = collection(db, 'familyWorshipSessions');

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

    this._protectedUnsubs.push(
      onSnapshot(
        familySessionsQuery,
        (snap) => {
          this.familySessions = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => {
              const da = a.worshipDate || '';
              const dbDate = b.worshipDate || '';
              if (da !== dbDate) return dbDate.localeCompare(da);
              return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
            });
          this.onUpdate?.();
        },
        (err) => {
          this.lastError = err?.message || '가족 공유 예배지를 불러오지 못했습니다.';
          this.onUpdate?.();
          handleFirestoreError(err, OperationType.LIST, 'familyWorshipSessions');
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

  /* ==================== FAMILY SHARED WORSHIP SESSIONS ==================== */
  listFamilySessions() {
    return [...this.familySessions];
  }

  getFamilySession(sessionId) {
    return this.familySessions.find((s) => s.id === sessionId) || null;
  }

  canEditFamilySession(session) {
    if (!session || !this.user || !this.isApprovedOrAdmin()) return false;
    return this.isAdmin() || session.ownerId === this.user.uid;
  }

  async saveFamilySession({ id = null, title, worshipDate = '', scriptures = [], hymns = [], sourceUrl = '', messageBody = '' }) {
    const u = auth.currentUser;
    if (!u) throw new Error('AUTH_REQUIRED');
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');

    const safeTitle = String(title || '').trim().slice(0, 140);
    if (!safeTitle) throw new Error('TITLE_REQUIRED');
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(worshipDate || '').trim())
      ? String(worshipDate).trim()
      : '';
    const safeScriptures = Array.isArray(scriptures)
      ? [...new Set(scriptures.map((s) => String(s || '').trim().slice(0, 60)).filter(Boolean))].slice(0, 5)
      : [];
    const safeHymns = Array.isArray(hymns)
      ? [...new Set(hymns.map((n) => Math.trunc(Number(n))).filter((n) => Number.isInteger(n) && n >= 1 && n <= 645))].slice(0, 6)
      : [];
    const rawUrl = String(sourceUrl || '').trim().slice(0, 500);
    let safeSourceUrl = '';
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          safeSourceUrl = parsed.href.slice(0, 500);
        }
      } catch {
        safeSourceUrl = '';
      }
    }
    const safeBody = String(messageBody || '').trim().slice(0, 12000);
    const now = new Date().toISOString();

    const existing = id ? this.getFamilySession(id) : null;
    if (existing) {
      if (!this.canEditFamilySession(existing)) throw new Error('PERMISSION_DENIED');
      const payload = {
        ownerId: existing.ownerId,
        authorName: existing.authorName,
        title: safeTitle,
        worshipDate: safeDate,
        scriptures: safeScriptures,
        hymns: safeHymns,
        sourceUrl: safeSourceUrl,
        messageBody: safeBody,
        createdAt: existing.createdAt,
        updatedAt: now
      };
      const path = `familyWorshipSessions/${existing.id}`;
      try {
        await setDoc(doc(db, 'familyWorshipSessions', existing.id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      return { id: existing.id, ...payload };
    }

    const docId = `${u.uid}_${Date.now()}`;
    const authorName = String(this.userProfile?.displayName || u.displayName || '가족').trim().slice(0, 80) || '가족';
    const payload = {
      ownerId: u.uid,
      authorName,
      title: safeTitle,
      worshipDate: safeDate,
      scriptures: safeScriptures,
      hymns: safeHymns,
      sourceUrl: safeSourceUrl,
      messageBody: safeBody,
      createdAt: now,
      updatedAt: now
    };
    const path = `familyWorshipSessions/${docId}`;
    try {
      await setDoc(doc(db, 'familyWorshipSessions', docId), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    return { id: docId, ...payload };
  }

  async deleteFamilySession(sessionId) {
    const existing = this.getFamilySession(sessionId);
    if (!existing) return;
    if (!this.canEditFamilySession(existing)) throw new Error('PERMISSION_DENIED');
    const path = `familyWorshipSessions/${existing.id}`;
    try {
      await deleteDoc(doc(db, 'familyWorshipSessions', existing.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  exportJSON() {
    return exportBookmarksPayload(this.bookmarks, this.highlights);
  }

  async importJSON(jsonStr) {
    if (!this.isApprovedOrAdmin()) throw new Error('APPROVAL_REQUIRED');
    const parsed = JSON.parse(jsonStr);
    let count = 0;
    if (Array.isArray(parsed.bookmarks)) {
      for (const raw of parsed.bookmarks.slice(0, 100)) {
        const clean = sanitizeImportedBookmark(raw);
        if (clean) {
          await this.saveBookmark(clean);
          count++;
        }
      }
    }
    return count;
  }
}
