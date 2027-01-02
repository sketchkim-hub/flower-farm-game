// 농장 자랑하기: 요약 만들기 · 글 거르기 · 올릴 내용 검사 (화면·Firebase와 분리해 테스트하기 쉽게)
export const SHARE_LIMITS = {
  farmName: 16,
  ownerName: 12,
  message: 40,
  imageB64: 280000,      // JPEG base64 글자 수 (약 210KB)
  imageBytes: 200000,    // JPEG 원본 바이트
  imageMaxSide: 960,
  latest: 8,
  cooldownSec: 90,
  lookValue: 32,
};

export const LOOK_SLOTS = ['hat', 'hair', 'top', 'boots', 'accessory'];

export const LOOK_LABELS = {
  hat_straw: '밀짚모자', hat_none: '모자 벗기', hat_cap: '천 모자', hat_wreath: '꽃 화관',
  hat_bucket: '벙거지 모자', hat_beret: '베레모', hat_festival: '축제 모자',
  hair_braid: '갈색 땋은 머리', hair_short: '짧은 머리', hair_auburn: '적갈색 머리',
  hair_black: '검은 머리', hair_pink: '분홍 머리',
  top_apron: '초록 앞치마', top_friend: '꽃길 친구 앞치마', top_work: '남색 작업복', top_knit: '꽃무늬 니트',
  top_overall: '멜빵 작업복', top_festival: '축제 한복',
  boot_brown: '갈색 장화', boot_yellow: '노란 장화', boot_red: '빨간 장화',
  acc_shears: '전정가위', acc_none: '소품 없이', acc_basket: '꽃 바구니',
  acc_scarf: '꽃무늬 목도리', acc_festival: '축제 소품',
};

const SEASONS = ['봄', '여름', '가을', '겨울'];
const DAYS_PER_SEASON = 7;

// 가벼운 욕설·광고 거르기. 완벽한 검열이 아니라 눈에 띄는 표현과 주소를 막습니다.
const BAD_WORDS = [
  '시발', '씨발', '병신', '지랄', '꺼져', '닥쳐', '좆', '존나', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ',
  'fuck', 'shit', 'bitch', 'asshole',
];
const URL_RE = /(?:https?:\/\/|www\.)\S+|(?:[a-z0-9-]+\.)+(?:com|net|org|kr|io|gg|me|co)(?:\/\S*)?/gi;
const CONTACT_RE = /(?:\d{2,4}[-\s]?\d{3,4}[-\s]?\d{4})|(?:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi;

export function moneyTier(gold) {
  const n = Number(gold) || 0;
  if (n < 0) return '빚이 있는 농장';
  if (n < 100000) return '10만 원 미만';
  if (n < 1000000) return '10만 원대';
  if (n < 10000000) return '100만 원대';
  if (n < 100000000) return '1000만 원대';
  return '1억 원 이상';
}

export function lookLabel(id) {
  if (!id || typeof id !== 'string') return '';
  return LOOK_LABELS[id] || id.replace(/_/g, ' ');
}

// PR #32 전후 모두: S.character.equipped 가 있으면 읽고, 없으면 null
export function readEquippedLook(state) {
  try {
    const eq = state && state.character && state.character.equipped;
    if (!eq || typeof eq !== 'object') return null;
    const look = {};
    for (const slot of LOOK_SLOTS) {
      const v = eq[slot];
      if (typeof v === 'string' && v.length > 0 && v.length <= SHARE_LIMITS.lookValue && /^[a-z0-9_]+$/i.test(v)) look[slot] = v;
    }
    return Object.keys(look).length ? look : null;
  } catch {
    return null;
  }
}

export function lookSummary(look) {
  if (!look || typeof look !== 'object') return '';
  return LOOK_SLOTS.map((s) => lookLabel(look[s])).filter(Boolean).join(' · ');
}

function countPlanted(state) {
  const plots = Array.isArray(state.plots) ? state.plots : [];
  return plots.filter((p) => p && p.sp && !p.rough).length;
}

function countFacilities(state) {
  const owned = state.owned && typeof state.owned === 'object' ? state.owned : {};
  let n = Object.values(owned).filter(Boolean).length;
  if (state.tiller) n += 1;
  n += Array.isArray(state.coolers) ? state.coolers.length : 0;
  const workers = state.workers && typeof state.workers === 'object' ? state.workers : {};
  n += Object.values(workers).filter(Boolean).length;
  return n;
}

export function buildFarmShareSummary(state, extra = {}) {
  const day = Math.max(0, Number(state.day) || 0);
  const seasonIdx = Math.floor(day / DAYS_PER_SEASON) % 4;
  const seasonDay = (day % DAYS_PER_SEASON) + 1;
  const seasonName = extra.seasonName || SEASONS[seasonIdx];
  const farmName = String(state.farmName || '꽃길농장').trim() || '꽃길농장';
  const ownerName = String(state.playerName || '하나').trim() || '하나';
  const look = extra.look !== undefined ? extra.look : readEquippedLook(state);
  return {
    farmName,
    ownerName,
    level: Math.max(1, Math.min(99, Math.round(Number(state.level) || 1))),
    seasonName,
    seasonDay,
    dateLabel: extra.dateLabel || `${seasonName} ${seasonDay}일`,
    moneyTier: moneyTier(state.gold),
    plantedCount: countPlanted(state),
    facilityCount: countFacilities(state),
    harvested: Math.max(0, Math.round(Number(state.stats && state.stats.harvested) || 0)),
    look: look || null,
  };
}

export function filterShareText(raw, maxLen) {
  let s = String(raw == null ? '' : raw);
  s = s.replace(/[\u0000-\u001F\u007F]/g, ' ');
  s = s.replace(CONTACT_RE, ' ');
  s = s.replace(URL_RE, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  const lower = s.toLowerCase();
  for (const w of BAD_WORDS) {
    if (lower.includes(w.toLowerCase())) {
      const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      s = s.replace(re, '·'.repeat(Math.min(w.length, 4)));
    }
  }
  s = s.replace(/\s+/g, ' ').trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

export function sanitizeShareMessage(raw) {
  return filterShareText(raw, SHARE_LIMITS.message);
}

function isInt(n, min, max) {
  return Number.isInteger(n) && n >= min && n <= max;
}

function validLook(look) {
  if (look == null) return true;
  if (typeof look !== 'object' || Array.isArray(look)) return false;
  const keys = Object.keys(look);
  if (!keys.length || keys.some((k) => !LOOK_SLOTS.includes(k))) return false;
  return keys.every((k) => typeof look[k] === 'string' && look[k].length > 0 && look[k].length <= SHARE_LIMITS.lookValue && /^[a-z0-9_]+$/i.test(look[k]));
}

const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export function validateSharePayload(p) {
  const errors = [];
  if (!p || typeof p !== 'object') return { ok: false, errors: ['empty'] };
  const farmName = filterShareText(p.farmName, SHARE_LIMITS.farmName);
  const ownerName = filterShareText(p.ownerName, SHARE_LIMITS.ownerName);
  const message = sanitizeShareMessage(p.message || '');
  if (!farmName) errors.push('farmName');
  if (!ownerName) errors.push('ownerName');
  if (!isInt(p.level, 1, 99)) errors.push('level');
  if (!SEASONS.includes(p.seasonName)) errors.push('seasonName');
  if (!isInt(p.seasonDay, 1, 7)) errors.push('seasonDay');
  if (typeof p.dateLabel !== 'string' || !p.dateLabel || p.dateLabel.length > 16) errors.push('dateLabel');
  if (typeof p.moneyTier !== 'string' || !p.moneyTier || p.moneyTier.length > 20) errors.push('moneyTier');
  if (!isInt(p.plantedCount, 0, 400)) errors.push('plantedCount');
  if (!isInt(p.facilityCount, 0, 80)) errors.push('facilityCount');
  if (!isInt(p.harvested, 0, 1000000)) errors.push('harvested');
  if (!validLook(p.look)) errors.push('look');
  if (p.imageMime !== 'image/jpeg') errors.push('imageMime');
  if (typeof p.image !== 'string' || p.image.length < 32 || p.image.length > SHARE_LIMITS.imageB64 || !B64_RE.test(p.image)) errors.push('image');
  if (!isInt(p.imageBytes, 32, SHARE_LIMITS.imageBytes)) errors.push('imageBytes');
  if (!isInt(p.imageW, 16, SHARE_LIMITS.imageMaxSide) || !isInt(p.imageH, 16, SHARE_LIMITS.imageMaxSide)) errors.push('imageSize');
  if (p.message && String(p.message).length > SHARE_LIMITS.message) errors.push('message');
  const refCode = typeof p.refCode === 'string' ? p.refCode.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (refCode && !/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(refCode)) errors.push('refCode');
  return {
    ok: errors.length === 0,
    errors,
    value: errors.length ? null : {
      farmName, ownerName, message,
      level: p.level, seasonName: p.seasonName, seasonDay: p.seasonDay, dateLabel: p.dateLabel,
      moneyTier: p.moneyTier, plantedCount: p.plantedCount, facilityCount: p.facilityCount,
      harvested: p.harvested, look: p.look || null,
      image: p.image, imageMime: 'image/jpeg', imageBytes: p.imageBytes, imageW: p.imageW, imageH: p.imageH,
      ...(refCode ? { refCode } : {}),
    },
  };
}

export function sharePageUrl(id, origin) {
  const base = String(origin || 'https://flowerpathfarm.com').replace(/\/$/, '');
  return `${base}/farm.html?id=${encodeURIComponent(id)}`;
}

export function shareMessageKo(summary, url) {
  const farm = (summary && summary.farmName) || '꽃길농장';
  const owner = (summary && summary.ownerName) || '';
  const who = owner ? `${owner}의 ${farm}` : farm;
  return `🌷 ${who}에 놀러 오세요!\n꽃길농장에서 키운 꽃밭을 구경해 보세요.\n${url || ''}`.trim();
}

export function jpegBytesFromBase64(b64) {
  if (typeof b64 !== 'string') return 0;
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(b64.length * 3 / 4) - pad);
}
