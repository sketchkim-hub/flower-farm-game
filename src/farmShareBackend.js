// 농장 자랑 저장소: Firebase(익명 로그인 + Firestore) 또는 설정이 없을 때의 빈 동작
import { FIREBASE_CONFIG, isFirebaseConfigured, SHARE_SITE_ORIGIN } from './firebase-config.js';
import { SHARE_LIMITS, sharePageUrl, validateSharePayload } from './farmShareCore.js';
import { normalizeReferralCode } from './referralCore.js';

const MOCK_KEY = 'flowerfarm-share-mock';
const MINE_KEY = 'flowerfarm-share-mine';

export function shareMockEnabled() {
  try {
    if (typeof location !== 'undefined' && /(?:\?|&)shareMock=1(?:&|$)/.test(location.search)) return true;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('flowerfarm-share-mock-on') === '1') return true;
  } catch { /* 저장소 없음 */ }
  return false;
}

export function backendMode() {
  if (shareMockEnabled()) return 'mock';
  if (isFirebaseConfigured()) return 'firebase';
  return 'off';
}

export function publicShareOrigin() {
  try {
    if (typeof location !== 'undefined' && /flowerpathfarm\.com$/i.test(location.hostname)) return location.origin;
    if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return location.origin;
  } catch { /* 앱 WebView */ }
  return SHARE_SITE_ORIGIN;
}

function readMine() {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch { return []; }
}
function writeMine(ids) {
  try { localStorage.setItem(MINE_KEY, JSON.stringify(ids.slice(-20))); } catch { /* 저장소 없음 */ }
}
export function rememberShareId(id) {
  const ids = readMine().filter((x) => x !== id);
  ids.push(id);
  writeMine(ids);
}
export function forgetShareId(id) {
  writeMine(readMine().filter((x) => x !== id));
}
export function myShareIds() { return readMine(); }

function mockDb() {
  try { return JSON.parse(localStorage.getItem(MOCK_KEY) || '{"shares":{},"reports":[]}'); } catch { return { shares: {}, reports: [] }; }
}
function mockSave(db) {
  try { localStorage.setItem(MOCK_KEY, JSON.stringify(db)); } catch { /* 저장소 없음 */ }
}

let fb = null;
export async function firebaseApp() {
  if (fb) return fb;
  const [{ initializeApp }, { getAuth, signInAnonymously }, fs] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = fs.getFirestore(app);
  fb = { app, auth, db, fs, signInAnonymously };
  return fb;
}

export async function ensureUser() {
  const f = await firebaseApp();
  if (f.auth.currentUser) return f.auth.currentUser;
  const cred = await f.signInAnonymously(f.auth);
  return cred.user;
}

export async function currentUid() {
  const mode = backendMode();
  if (mode === 'mock') return 'mock-user';
  if (mode !== 'firebase') return null;
  try { return (await ensureUser()).uid; } catch { return null; }
}

function newMockId() {
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export async function uploadFarmShare(payload) {
  const checked = validateSharePayload(payload);
  if (!checked.ok) throw new Error('invalid');
  const mode = backendMode();
  if (mode === 'off') throw new Error('offline');
  if (mode === 'mock') {
    const db = mockDb();
    const id = newMockId();
    const refCode = normalizeReferralCode(checked.value.refCode);
    db.shares[id] = { ...checked.value, uid: 'mock-user', createdAt: Date.now(), v: 1, refCode: refCode || '' };
    mockSave(db);
    rememberShareId(id);
    const extra = refCode ? `&ref=${encodeURIComponent(refCode)}` : '';
    return { id, url: sharePageUrl(id, publicShareOrigin()) + '&shareMock=1' + extra };
  }
  const f = await firebaseApp();
  const user = await ensureUser();
  const { doc, collection, writeBatch, serverTimestamp } = f.fs;
  const shareRef = doc(collection(f.db, 'farmShares'));
  const limitRef = doc(f.db, 'shareLimits', user.uid);
  const batch = writeBatch(f.db);
  batch.set(limitRef, { lastShareAt: serverTimestamp(), lastShareId: shareRef.id });
  const refCode = normalizeReferralCode(checked.value.refCode);
  const body = {
    v: 1,
    uid: user.uid,
    ...checked.value,
    createdAt: serverTimestamp(),
  };
  if (refCode) body.refCode = refCode;
  else delete body.refCode;
  batch.set(shareRef, body);
  await batch.commit();
  rememberShareId(shareRef.id);
  const extra = refCode ? `&ref=${encodeURIComponent(refCode)}` : '';
  return { id: shareRef.id, url: sharePageUrl(shareRef.id, publicShareOrigin()) + extra };
}

function fromDoc(id, data) {
  if (!data) return null;
  return {
    id,
    uid: data.uid || '',
    farmName: data.farmName,
    ownerName: data.ownerName,
    message: data.message || '',
    level: data.level,
    seasonName: data.seasonName,
    seasonDay: data.seasonDay,
    dateLabel: data.dateLabel,
    moneyTier: data.moneyTier,
    plantedCount: data.plantedCount,
    facilityCount: data.facilityCount,
    harvested: data.harvested,
    look: data.look || null,
    refCode: data.refCode || '',
    image: data.image,
    imageMime: data.imageMime || 'image/jpeg',
    imageW: data.imageW,
    imageH: data.imageH,
    createdAt: data.createdAt && data.createdAt.toMillis ? data.createdAt.toMillis() : (data.createdAt || 0),
  };
}

export async function getFarmShare(id) {
  if (!id || !/^[A-Za-z0-9_-]{4,80}$/.test(id)) return null;
  const mode = backendMode();
  if (mode === 'mock') return fromDoc(id, mockDb().shares[id]);
  if (mode !== 'firebase') return null;
  const f = await firebaseApp();
  const snap = await f.fs.getDoc(f.fs.doc(f.db, 'farmShares', id));
  return snap.exists() ? fromDoc(snap.id, snap.data()) : null;
}

export async function listLatestShares(n = SHARE_LIMITS.latest) {
  const mode = backendMode();
  const lim = Math.max(1, Math.min(SHARE_LIMITS.latest, n | 0));
  if (mode === 'mock') {
    return Object.entries(mockDb().shares)
      .map(([id, d]) => fromDoc(id, d))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, lim);
  }
  if (mode !== 'firebase') return [];
  const f = await firebaseApp();
  const q = f.fs.query(f.fs.collection(f.db, 'farmShares'), f.fs.orderBy('createdAt', 'desc'), f.fs.limit(lim));
  const snap = await f.fs.getDocs(q);
  return snap.docs.map((d) => fromDoc(d.id, d.data()));
}

export async function deleteFarmShare(id) {
  const mode = backendMode();
  if (mode === 'mock') {
    const db = mockDb();
    if (!db.shares[id]) throw new Error('missing');
    delete db.shares[id];
    mockSave(db);
    forgetShareId(id);
    return true;
  }
  if (mode !== 'firebase') throw new Error('offline');
  const f = await firebaseApp();
  const user = await ensureUser();
  const ref = f.fs.doc(f.db, 'farmShares', id);
  const snap = await f.fs.getDoc(ref);
  if (!snap.exists()) throw new Error('missing');
  if (snap.data().uid !== user.uid) throw new Error('forbidden');
  await f.fs.deleteDoc(ref);
  forgetShareId(id);
  return true;
}

export async function reportFarmShare(id, reason) {
  const mode = backendMode();
  const why = String(reason || '기타').slice(0, 40);
  if (mode === 'mock') {
    const db = mockDb();
    db.reports.push({ shareId: id, reason: why, createdAt: Date.now() });
    mockSave(db);
    return true;
  }
  if (mode !== 'firebase') throw new Error('offline');
  const f = await firebaseApp();
  const user = await ensureUser();
  const rid = `${id}_${user.uid}`.slice(0, 120);
  await f.fs.setDoc(f.fs.doc(f.db, 'farmShareReports', rid), {
    shareId: id,
    uid: user.uid,
    reason: why,
    createdAt: f.fs.serverTimestamp(),
  });
  return true;
}

export function imageDataUrl(share) {
  if (!share || !share.image) return '';
  return `data:${share.imageMime || 'image/jpeg'};base64,${share.image}`;
}
