// 추천인 저장소: Firebase(익명 로그인 + Firestore) 또는 미리보기용 모의 저장소
import { backendMode, firebaseApp, ensureUser } from './farmShareBackend.js';
import {
  generateReferralCode, normalizeReferralCode, canCreditFriend, canClaimReferrerReward,
  REFERRAL_MAX_FRIENDS, REFERRAL_CLAIM_LEVEL,
} from './referralCore.js';

const MOCK_KEY = 'flowerfarm-referral-mock';
const CODE_KEY = 'flowerfarm-referral-code';
const PENDING_KEY = 'flowerfarm-referral-pending';

export function referralMockEnabled() {
  try {
    if (typeof location !== 'undefined' && /(?:\?|&)referralMock=1(?:&|$)/.test(location.search)) return true;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('flowerfarm-referral-mock-on') === '1') return true;
  } catch { /* 저장소 없음 */ }
  return false;
}

export function referralBackendMode() {
  if (referralMockEnabled()) return 'mock';
  return backendMode() === 'firebase' ? 'firebase' : 'off';
}

export function referralEnabled() {
  return referralBackendMode() !== 'off';
}

export function readCachedCode() {
  try { return normalizeReferralCode(localStorage.getItem(CODE_KEY) || ''); } catch { return ''; }
}
export function writeCachedCode(code) {
  const c = normalizeReferralCode(code);
  try { if (c) localStorage.setItem(CODE_KEY, c); } catch { /* 저장소 없음 */ }
  return c;
}

export function readPendingCode() {
  try { return normalizeReferralCode(localStorage.getItem(PENDING_KEY) || ''); } catch { return ''; }
}
export function writePendingCode(code) {
  const c = normalizeReferralCode(code);
  try {
    if (c) localStorage.setItem(PENDING_KEY, c);
    else localStorage.removeItem(PENDING_KEY);
  } catch { /* 저장소 없음 */ }
  return c;
}

function mockDb() {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY) || '{"codes":{},"profiles":{},"redemptions":{},"progress":{}}');
  } catch {
    return { codes: {}, profiles: {}, redemptions: {}, progress: {} };
  }
}
function mockSave(db) {
  try { localStorage.setItem(MOCK_KEY, JSON.stringify(db)); } catch { /* 저장소 없음 */ }
}

function seedMock() {
  const db = mockDb();
  if (!db.profiles['mock-user']) {
    db.codes.KKATG2 = { uid: 'mock-user' };
    db.profiles['mock-user'] = { code: 'KKATG2', credited: ['mock-friend-a', 'mock-friend-b', 'mock-friend-c'], claimed: [] };
    db.progress['mock-friend-a'] = { uid: 'mock-friend-a', referrerUid: 'mock-user', level: 5 };
    db.progress['mock-friend-b'] = { uid: 'mock-friend-b', referrerUid: 'mock-user', level: 3 };
    db.progress['mock-friend-c'] = { uid: 'mock-friend-c', referrerUid: 'mock-user', level: 6 };
    mockSave(db);
  }
  return db;
}

export async function referralUid() {
  const mode = referralBackendMode();
  if (mode === 'mock') return 'mock-user';
  if (mode !== 'firebase') return null;
  try { return (await ensureUser()).uid; } catch { return null; }
}

export async function lookupReferralCode(code) {
  const c = normalizeReferralCode(code);
  if (!c) return null;
  const mode = referralBackendMode();
  if (mode === 'mock') {
    const db = seedMock();
    const row = db.codes[c];
    if (row) return { code: c, uid: row.uid };
    if (c === 'FRND22') {
      db.codes.FRND22 = { uid: 'mock-referrer' };
      db.profiles['mock-referrer'] = db.profiles['mock-referrer'] || { code: 'FRND22', credited: [], claimed: [] };
      mockSave(db);
      return { code: c, uid: 'mock-referrer' };
    }
    return null;
  }
  if (mode !== 'firebase') return null;
  const f = await firebaseApp();
  const snap = await f.fs.getDoc(f.fs.doc(f.db, 'referralCodes', c));
  if (!snap.exists()) return null;
  return { code: c, uid: snap.data().uid };
}

export async function ensureReferralProfile() {
  const mode = referralBackendMode();
  if (mode === 'off') return null;
  if (mode === 'mock') {
    const db = seedMock();
    writeCachedCode(db.profiles['mock-user'].code);
    return { uid: 'mock-user', ...db.profiles['mock-user'] };
  }
  const f = await firebaseApp();
  const user = await ensureUser();
  const pref = f.fs.doc(f.db, 'referralProfiles', user.uid);
  const existing = await f.fs.getDoc(pref);
  if (existing.exists()) {
    const data = existing.data();
    writeCachedCode(data.code);
    return { uid: user.uid, code: data.code, credited: data.credited || [], claimed: data.claimed || [] };
  }
  for (let i = 0; i < 8; i++) {
    const code = generateReferralCode();
    const batch = f.fs.writeBatch(f.db);
    batch.set(pref, {
      code,
      credited: [],
      claimed: [],
      createdAt: f.fs.serverTimestamp(),
    });
    batch.set(f.fs.doc(f.db, 'referralCodes', code), {
      uid: user.uid,
      createdAt: f.fs.serverTimestamp(),
    });
    try {
      await batch.commit();
      writeCachedCode(code);
      return { uid: user.uid, code, credited: [], claimed: [] };
    } catch {
      const again = await f.fs.getDoc(pref);
      if (again.exists()) {
        const data = again.data();
        writeCachedCode(data.code);
        return { uid: user.uid, code: data.code, credited: data.credited || [], claimed: data.claimed || [] };
      }
    }
  }
  throw new Error('code');
}

export async function loadReferralProfile() {
  const mode = referralBackendMode();
  if (mode === 'off') return null;
  if (mode === 'mock') {
    const db = seedMock();
    return { uid: 'mock-user', ...db.profiles['mock-user'] };
  }
  const f = await firebaseApp();
  const user = await ensureUser();
  const snap = await f.fs.getDoc(f.fs.doc(f.db, 'referralProfiles', user.uid));
  if (!snap.exists()) return ensureReferralProfile();
  const data = snap.data();
  writeCachedCode(data.code);
  return { uid: user.uid, code: data.code, credited: data.credited || [], claimed: data.claimed || [] };
}

export async function loadFriendLevels(profile) {
  const levels = {};
  const credited = (profile && profile.credited) || [];
  const mode = referralBackendMode();
  if (mode === 'mock') {
    const db = seedMock();
    for (const uid of credited) levels[uid] = (db.progress[uid] && db.progress[uid].level) || 1;
    return levels;
  }
  if (mode !== 'firebase' || !credited.length) return levels;
  const f = await firebaseApp();
  await Promise.all(credited.map(async (uid) => {
    try {
      const snap = await f.fs.getDoc(f.fs.doc(f.db, 'referralProgress', uid));
      levels[uid] = snap.exists() ? (snap.data().level || 1) : 1;
    } catch {
      levels[uid] = 1;
    }
  }));
  return levels;
}

export async function redeemReferralCode(code) {
  const c = normalizeReferralCode(code);
  if (!c) throw new Error('invalid');
  const mode = referralBackendMode();
  if (mode === 'off') throw new Error('offline');
  const found = await lookupReferralCode(c);
  if (!found) throw new Error('missing');
  const uid = await referralUid();
  if (!uid) throw new Error('offline');
  if (found.uid === uid) throw new Error('self');

  if (mode === 'mock') {
    const db = seedMock();
    if (db.redemptions[uid]) throw new Error('already');
    if (!db.profiles[found.uid]) {
      db.profiles[found.uid] = { code: c, credited: [], claimed: [] };
      db.codes[c] = { uid: found.uid };
    }
    const profile = db.profiles[found.uid];
    const credit = canCreditFriend(profile, uid, found.uid);
    if (credit.ok) profile.credited = [...(profile.credited || []), uid];
    db.redemptions[uid] = { code: c, referrerUid: found.uid };
    db.progress[uid] = { uid, referrerUid: found.uid, level: 1 };
    mockSave(db);
    return { code: c, referrerUid: found.uid, credited: credit.ok };
  }

  const f = await firebaseApp();
  const user = await ensureUser();
  const redRef = f.fs.doc(f.db, 'referralRedemptions', user.uid);
  const already = await f.fs.getDoc(redRef);
  if (already.exists()) throw new Error('already');
  const pref = f.fs.doc(f.db, 'referralProfiles', found.uid);
  const psnap = await f.fs.getDoc(pref);
  if (!psnap.exists()) throw new Error('missing');
  const profile = psnap.data();
  const credit = canCreditFriend(profile, user.uid, found.uid);
  const batch = f.fs.writeBatch(f.db);
  batch.set(redRef, {
    code: c,
    referrerUid: found.uid,
    createdAt: f.fs.serverTimestamp(),
  });
  batch.set(f.fs.doc(f.db, 'referralProgress', user.uid), {
    uid: user.uid,
    referrerUid: found.uid,
    level: 1,
    updatedAt: f.fs.serverTimestamp(),
  });
  if (credit.ok) {
    batch.update(pref, { credited: [...(profile.credited || []), user.uid] });
  }
  await batch.commit();
  return { code: c, referrerUid: found.uid, credited: credit.ok };
}

export async function writeReferralProgress(level) {
  const lv = Math.max(1, Math.min(99, Math.round(Number(level) || 1)));
  const mode = referralBackendMode();
  if (mode === 'off') return false;
  const uid = await referralUid();
  if (!uid) return false;
  if (mode === 'mock') {
    const db = seedMock();
    if (!db.progress[uid] && !db.redemptions[uid]) return false;
    const prev = db.progress[uid] || { uid, referrerUid: (db.redemptions[uid] && db.redemptions[uid].referrerUid) || '', level: 1 };
    db.progress[uid] = { ...prev, level: Math.max(prev.level || 1, lv) };
    mockSave(db);
    return true;
  }
  const f = await firebaseApp();
  const ref = f.fs.doc(f.db, 'referralProgress', uid);
  const snap = await f.fs.getDoc(ref);
  if (!snap.exists()) return false;
  const prev = snap.data();
  if ((prev.level || 1) >= lv) return true;
  await f.fs.updateDoc(ref, { level: lv, updatedAt: f.fs.serverTimestamp() });
  return true;
}

export async function claimReferrerReward(friendUid) {
  const mode = referralBackendMode();
  if (mode === 'off') throw new Error('offline');
  const profile = await loadReferralProfile();
  const levels = await loadFriendLevels(profile);
  const check = canClaimReferrerReward(profile, friendUid, levels[friendUid]);
  if (!check.ok) throw new Error(check.reason);
  if (mode === 'mock') {
    const db = seedMock();
    db.profiles['mock-user'].claimed = [...(db.profiles['mock-user'].claimed || []), friendUid];
    mockSave(db);
    return true;
  }
  const f = await firebaseApp();
  const user = await ensureUser();
  const pref = f.fs.doc(f.db, 'referralProfiles', user.uid);
  await f.fs.updateDoc(pref, { claimed: [...(profile.claimed || []), friendUid] });
  return true;
}

export async function myRedemption() {
  const mode = referralBackendMode();
  const uid = await referralUid();
  if (!uid || mode === 'off') return null;
  if (mode === 'mock') {
    const db = seedMock();
    return db.redemptions[uid] || null;
  }
  const f = await firebaseApp();
  const snap = await f.fs.getDoc(f.fs.doc(f.db, 'referralRedemptions', uid));
  return snap.exists() ? snap.data() : null;
}

export { REFERRAL_MAX_FRIENDS, REFERRAL_CLAIM_LEVEL };
