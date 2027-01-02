// 추천인 링크: 코드 만들기·읽기, 새 농장 판별, 보상 한도 (화면·Firebase와 분리)
export const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const REFERRAL_CODE_LEN = 6;
export const REFERRAL_MAX_FRIENDS = 10;
export const REFERRAL_CLAIM_LEVEL = 5;
export const REFERRAL_FRIEND_GOLD = 1000000;
export const REFERRAL_REFERRER_GOLD = 1000000;
export const REFERRAL_REFERRER_GEMS = 10;
export const REFERRAL_COSMETIC_ID = 'top_friend';
export const REFERRAL_MANUAL_DAYS = 3;
export const PLAY_APP_ID = 'com.sketchkimhub.kkotgilfarm';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_APP_ID}`;
export const WEB_PLAY_ORIGIN = 'https://flowerpathfarm.com';

const CODE_RE = new RegExp(`^[${REFERRAL_ALPHABET}]{${REFERRAL_CODE_LEN}}$`);

export function normalizeReferralCode(raw) {
  const s = String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_RE.test(s) ? s : '';
}

export function isReferralCode(raw) {
  return !!normalizeReferralCode(raw);
}

export function generateReferralCode(rand = Math.random) {
  let out = '';
  for (let i = 0; i < REFERRAL_CODE_LEN; i++) {
    const n = Math.floor(rand() * REFERRAL_ALPHABET.length) % REFERRAL_ALPHABET.length;
    out += REFERRAL_ALPHABET[n];
  }
  return out;
}

function decodeMaybe(s) {
  try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch { return String(s); }
}

function codeFromParams(params) {
  if (!params) return '';
  const direct = normalizeReferralCode(params.get('ref') || params.get('referral') || '');
  if (direct) return direct;
  const nested = params.get('referrer');
  if (nested) return parseReferralCode(nested);
  return '';
}

export function parseReferralCode(raw) {
  if (raw == null) return '';
  const text = decodeMaybe(String(raw).trim());
  if (!text) return '';
  const asCode = normalizeReferralCode(text);
  if (asCode) return asCode;
  try {
    const url = new URL(text, WEB_PLAY_ORIGIN);
    const fromUrl = codeFromParams(url.searchParams);
    if (fromUrl) return fromUrl;
  } catch { /* 주소가 아님 */ }
  const qIndex = text.indexOf('?');
  const query = qIndex >= 0 ? text.slice(qIndex + 1) : text;
  try {
    const fromQuery = codeFromParams(new URLSearchParams(query));
    if (fromQuery) return fromQuery;
  } catch { /* 쿼리가 아님 */ }
  const m = /(?:^|[?&#\s])ref=([A-Za-z0-9]+)/i.exec(text);
  return m ? normalizeReferralCode(m[1]) : '';
}

export function webReferralUrl(code, origin = WEB_PLAY_ORIGIN) {
  const c = normalizeReferralCode(code);
  const base = String(origin || WEB_PLAY_ORIGIN).replace(/\/$/, '');
  return c ? `${base}/?ref=${encodeURIComponent(c)}` : `${base}/`;
}

export function playReferralUrl(code) {
  const c = normalizeReferralCode(code);
  if (!c) return PLAY_STORE_URL;
  return `${PLAY_STORE_URL}&referrer=${encodeURIComponent(`ref=${c}`)}`;
}

export function farmSharePlayLinks(code, origin = WEB_PLAY_ORIGIN) {
  const c = normalizeReferralCode(code);
  const base = String(origin || WEB_PLAY_ORIGIN).replace(/\/$/, '');
  return {
    play: c ? `${base}/?ref=${encodeURIComponent(c)}` : `${base}/`,
    store: playReferralUrl(c),
    code: c,
  };
}

export function referralShareMessageKo(code, { webUrl, playUrl } = {}) {
  const c = normalizeReferralCode(code);
  const web = webUrl || webReferralUrl(c);
  const play = playUrl || playReferralUrl(c);
  return [
    '꽃길농장에서 같이 꽃 키워 볼래요?',
    '제 추천 링크로 새 농장을 시작하면 시작 지원금 100만 원과 꽃길 친구 앞치마를 드려요.',
    c ? `추천 코드: ${c}` : '',
    `웹에서 하기: ${web}`,
    `앱 설치: ${play}`,
  ].filter(Boolean).join('\n');
}

export function isProgressedSave(state) {
  if (!state || typeof state !== 'object') return false;
  const day = Number(state.day) || 0;
  const level = Number(state.level) || 1;
  const harvested = Number(state.stats && state.stats.harvested) || 0;
  const sold = Number(state.stats && state.stats.sold) || 0;
  return day > 0 || level > 1 || harvested > 0 || sold > 0;
}

export function isBrandNewSave(state) {
  return !isProgressedSave(state);
}

export function canRedeemReferral(state, referral = {}) {
  if (referral && referral.redeemed) return { ok: false, reason: 'already' };
  if (!isBrandNewSave(state)) return { ok: false, reason: 'progressed' };
  return { ok: true, reason: '' };
}

export function canEnterReferralCode(state, referral = {}) {
  if (referral && referral.redeemed) return { ok: false, reason: 'already' };
  if (!state) return { ok: true, reason: '' };
  const day = Number(state.day) || 0;
  if (day > REFERRAL_MANUAL_DAYS) return { ok: false, reason: 'late' };
  if ((Number(state.level) || 1) >= REFERRAL_CLAIM_LEVEL) return { ok: false, reason: 'late' };
  return { ok: true, reason: '' };
}

export function emptyReferralSave() {
  return {
    redeemed: false,
    welcomeGranted: false,
    referrerCode: '',
    claimedFriends: {},
  };
}

export function normalizeReferralSave(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const claimed = {};
  const bag = src.claimedFriends && typeof src.claimedFriends === 'object' ? src.claimedFriends : {};
  for (const [uid, on] of Object.entries(bag)) {
    if (on && typeof uid === 'string' && uid.length > 0 && uid.length <= 128) claimed[uid] = true;
  }
  return {
    redeemed: !!src.redeemed,
    welcomeGranted: !!src.welcomeGranted,
    referrerCode: normalizeReferralCode(src.referrerCode),
    claimedFriends: claimed,
  };
}

export function friendWelcomeReward() {
  return {
    gold: REFERRAL_FRIEND_GOLD,
    gems: 0,
    cosmeticId: REFERRAL_COSMETIC_ID,
  };
}

export function referrerClaimReward() {
  return {
    gold: REFERRAL_REFERRER_GOLD,
    gems: REFERRAL_REFERRER_GEMS,
  };
}

export function applyFriendWelcome(state, referral) {
  const nextRef = normalizeReferralSave(referral);
  if (nextRef.welcomeGranted) return { ok: false, reason: 'already', state, referral: nextRef };
  const reward = friendWelcomeReward();
  const next = { ...state, gold: (Number(state.gold) || 0) + reward.gold };
  nextRef.welcomeGranted = true;
  nextRef.redeemed = true;
  return { ok: true, reason: '', state: next, referral: nextRef, reward };
}

export function creditedCount(profile) {
  const list = profile && Array.isArray(profile.credited) ? profile.credited : [];
  return Math.min(REFERRAL_MAX_FRIENDS, list.length);
}

export function claimedCount(profile) {
  const list = profile && Array.isArray(profile.claimed) ? profile.claimed : [];
  return Math.min(REFERRAL_MAX_FRIENDS, list.length);
}

export function canCreditFriend(profile, friendUid, referrerUid) {
  if (!friendUid || !referrerUid) return { ok: false, reason: 'missing' };
  if (friendUid === referrerUid) return { ok: false, reason: 'self' };
  const credited = profile && Array.isArray(profile.credited) ? profile.credited : [];
  if (credited.includes(friendUid)) return { ok: false, reason: 'dup' };
  if (credited.length >= REFERRAL_MAX_FRIENDS) return { ok: false, reason: 'cap' };
  return { ok: true, reason: '' };
}

export function canClaimReferrerReward(profile, friendUid, friendLevel) {
  const credited = profile && Array.isArray(profile.credited) ? profile.credited : [];
  const claimed = profile && Array.isArray(profile.claimed) ? profile.claimed : [];
  if (!friendUid) return { ok: false, reason: 'missing' };
  if (!credited.includes(friendUid)) return { ok: false, reason: 'not-credited' };
  if (claimed.includes(friendUid)) return { ok: false, reason: 'already' };
  if (claimed.length >= REFERRAL_MAX_FRIENDS) return { ok: false, reason: 'cap' };
  if ((Number(friendLevel) || 0) < REFERRAL_CLAIM_LEVEL) return { ok: false, reason: 'level' };
  return { ok: true, reason: '' };
}

export function referralProgressSummary(profile, levels = {}) {
  const credited = profile && Array.isArray(profile.credited) ? profile.credited.slice(0, REFERRAL_MAX_FRIENDS) : [];
  const claimed = profile && Array.isArray(profile.claimed) ? profile.claimed : [];
  let reached = 0;
  for (const uid of credited) {
    if ((Number(levels[uid]) || 0) >= REFERRAL_CLAIM_LEVEL) reached += 1;
  }
  return {
    joined: credited.length,
    reached,
    claimed: claimed.filter((uid) => credited.includes(uid)).length,
    max: REFERRAL_MAX_FRIENDS,
  };
}

export function captureReferralFromSearch(search) {
  try {
    const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    return codeFromParams(params);
  } catch {
    return '';
  }
}
