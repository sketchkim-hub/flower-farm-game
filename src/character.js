// 주인 캐릭터 꾸미기: 겉모습만 바꾸고 수확·성장·판매에는 영향이 없습니다.
// 옛 저장에 character 칸이 없으면 기본 옷차림(밀짚모자·앞치마·땋은 머리)으로 이어집니다.
import { withJosa } from './josa.js';

export const CHAR_SLOTS = [
  ['hat', '모자'],
  ['hair', '머리'],
  ['top', '옷'],
  ['boots', '장화'],
  ['accessory', '소품'],
];

export const DEFAULT_LOOK = {
  hat: 'hat_straw',
  hair: 'hair_braid',
  top: 'top_apron',
  boots: 'boot_brown',
  accessory: 'acc_shears',
};

export const CHAR_OUTFIT_PACK = 'char_outfit_pack';
export const CHAR_OUTFIT_ITEMS = ['hat_festival', 'top_festival', 'acc_festival'];

// unlock: free | play | gems | pack | referral
// play 조건은 level / harvested / sold 중 하나만 씁니다.
export const COSMETICS = {
  hat_straw: { slot: 'hat', name: '밀짚모자', icon: '👒', desc: '하나가 처음부터 쓰던 밀짚모자', unlock: 'free' },
  hat_none: { slot: 'hat', name: '모자 벗기', icon: '🙂', desc: '모자를 벗고 머리를 보여 줘요', unlock: 'free' },
  hair_braid: { slot: 'hair', name: '갈색 땋은 머리', icon: '🟤', desc: '기본 머리 모양과 색', unlock: 'free' },
  top_apron: { slot: 'top', name: '초록 앞치마', icon: '🟢', desc: '꽃일하기 편한 기본 앞치마', unlock: 'free' },
  top_friend: { slot: 'top', name: '꽃길 친구 앞치마', icon: '🌸', desc: '추천 링크로 시작한 친구에게만 주는 앞치마', unlock: 'referral' },
  boot_brown: { slot: 'boots', name: '갈색 장화', icon: '🟤', desc: '밭에서 신던 기본 장화', unlock: 'free' },
  acc_shears: { slot: 'accessory', name: '전정가위', icon: '✂️', desc: '봉오리를 자를 때 쓰는 가위', unlock: 'free' },
  acc_none: { slot: 'accessory', name: '소품 없이', icon: '✋', desc: '손에 아무것도 들지 않아요', unlock: 'free' },

  hat_cap: { slot: 'hat', name: '천 모자', icon: '🧢', desc: '햇빛을 가리는 가벼운 천 모자', unlock: 'play', level: 3 },
  hair_short: { slot: 'hair', name: '짧은 머리', icon: '✂️', desc: '일하기 편하게 짧게 자른 머리', unlock: 'play', level: 4 },
  top_work: { slot: 'top', name: '남색 작업복', icon: '🔵', desc: '소매를 걷기 좋은 작업복', unlock: 'play', level: 5 },
  acc_basket: { slot: 'accessory', name: '꽃 바구니', icon: '🧺', desc: '허리에 차는 작은 꽃 바구니', unlock: 'play', harvested: 20 },
  boot_yellow: { slot: 'boots', name: '노란 장화', icon: '🟡', desc: '비 오는 날에도 눈에 띄는 장화', unlock: 'play', harvested: 40 },
  hat_wreath: { slot: 'hat', name: '꽃 화관', icon: '🌸', desc: '직접 만든 꽃으로 엮은 화관', unlock: 'play', sold: 25 },
  hair_auburn: { slot: 'hair', name: '적갈색 머리', icon: '🟧', desc: '따뜻한 적갈색으로 물들인 땋은 머리', unlock: 'play', level: 6 },

  hair_black: { slot: 'hair', name: '검은 머리', icon: '⚫', desc: '차분한 검은색 땋은 머리', unlock: 'gems', gems: 15 },
  hair_pink: { slot: 'hair', name: '분홍 머리', icon: '💗', desc: '꽃잎처럼 밝은 분홍 머리', unlock: 'gems', gems: 20 },
  boot_red: { slot: 'boots', name: '빨간 장화', icon: '🔴', desc: '농장 길을 걷는 빨간 장화', unlock: 'gems', gems: 20 },
  hat_bucket: { slot: 'hat', name: '벙거지 모자', icon: '🎩', desc: '챙이 둥근 벙거지 모자', unlock: 'gems', gems: 25 },
  acc_scarf: { slot: 'accessory', name: '꽃무늬 목도리', icon: '🧣', desc: '목에 두르는 꽃무늬 목도리', unlock: 'gems', gems: 25 },
  top_knit: { slot: 'top', name: '꽃무늬 니트', icon: '🧶', desc: '꽃이 수놓인 포근한 니트', unlock: 'gems', gems: 30 },
  hat_beret: { slot: 'hat', name: '베레모', icon: '🎨', desc: '옆으로 살짝 기울인 베레모', unlock: 'gems', gems: 30 },
  top_overall: { slot: 'top', name: '멜빵 작업복', icon: '👖', desc: '멜빵이 달린 편한 작업복', unlock: 'gems', gems: 35 },
  hair_silver: { slot: 'hair', name: '은빛 머리', icon: '⚪', desc: '달빛 같은 은빛 땋은 머리', unlock: 'gems', gems: 35 },
  hat_ribbon: { slot: 'hat', name: '리본 밀짚모자', icon: '🎀', desc: '큰 리본을 단 밀짚모자', unlock: 'gems', gems: 40 },
  top_hanbok: { slot: 'top', name: '꽃길 저고리', icon: '👘', desc: '꽃길 농장 빛깔의 저고리', unlock: 'gems', gems: 40 },

  hat_festival: { slot: 'hat', name: '축제 화관', icon: '💐', desc: '축제 한복 세트에만 들어 있는 화관', unlock: 'pack' },
  top_festival: { slot: 'top', name: '축제 한복', icon: '🎉', desc: '축제 한복 세트에만 들어 있는 옷', unlock: 'pack' },
  acc_festival: { slot: 'accessory', name: '꽃 목걸이', icon: '📿', desc: '축제 한복 세트에만 들어 있는 목걸이', unlock: 'pack' },
};

export const COSMETIC_IDS = Object.keys(COSMETICS);

const SLOT_IDS = CHAR_SLOTS.map(([id]) => id);

export function emptyCharacter() {
  return { equipped: { ...DEFAULT_LOOK }, owned: {} };
}

export function cosmeticById(id) {
  return COSMETICS[id] || null;
}

export function playUnlocked(item, ctx = {}) {
  if (!item || item.unlock !== 'play') return false;
  if (item.level && (ctx.level || 1) < item.level) return false;
  if (item.harvested && (ctx.harvested || 0) < item.harvested) return false;
  if (item.sold && (ctx.sold || 0) < item.sold) return false;
  return true;
}

export function playLockText(item) {
  if (!item || item.unlock !== 'play') return '';
  if (item.level) return `Lv.${item.level} 달성`;
  if (item.harvested) return `수확 ${item.harvested}속`;
  if (item.sold) return `판매 ${item.sold}속`;
  return '플레이로 얻기';
}

export function isOwned(id, ctx = {}) {
  const item = COSMETICS[id];
  if (!item) return false;
  if (item.unlock === 'free') return true;
  if (item.unlock === 'play' && playUnlocked(item, ctx)) return true;
  if (ctx.owned && ctx.owned[id]) return true;
  if (ctx.ledger && ctx.ledger[id]) return true;
  return false;
}

export function ownedMap(ctx = {}) {
  const out = {};
  for (const id of COSMETIC_IDS) if (isOwned(id, ctx)) out[id] = true;
  return out;
}

function cleanOwned(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const [id, on] of Object.entries(src)) {
    if (on && COSMETICS[id] && COSMETICS[id].unlock !== 'free') out[id] = true;
  }
  return out;
}

export function migrateCharacter(raw, ctx = {}) {
  const base = emptyCharacter();
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const owned = { ...cleanOwned(src.owned), ...cleanOwned(ctx.ledger) };
  const merged = { ...ctx, owned, ledger: { ...(ctx.ledger || {}), ...owned } };
  const equipped = { ...DEFAULT_LOOK };
  const saved = src.equipped && typeof src.equipped === 'object' ? src.equipped : {};
  for (const slot of SLOT_IDS) {
    const id = saved[slot];
    if (id && COSMETICS[id] && COSMETICS[id].slot === slot && isOwned(id, merged)) equipped[slot] = id;
  }
  return { equipped, owned };
}

export function lookOf(character) {
  const eq = character && character.equipped ? character.equipped : DEFAULT_LOOK;
  const look = { ...DEFAULT_LOOK };
  for (const slot of SLOT_IDS) {
    const id = eq[slot];
    if (id && COSMETICS[id] && COSMETICS[id].slot === slot) look[slot] = id;
  }
  return look;
}

export function equipItem(character, itemId, ctx = {}) {
  const item = COSMETICS[itemId];
  if (!item) return { ok: false, reason: '없는 옷이에요', character };
  if (!isOwned(itemId, { ...ctx, owned: { ...(character && character.owned), ...(ctx.owned || {}) } })) {
    return { ok: false, reason: item.unlock === 'play' ? `${playLockText(item)} 하면 받아요` : '아직 가지고 있지 않아요', character };
  }
  const next = migrateCharacter(character, ctx);
  next.equipped[item.slot] = itemId;
  return { ok: true, reason: '', character: next, slot: item.slot, id: itemId };
}

export function unequipSlot(character, slot, ctx = {}) {
  if (!SLOT_IDS.includes(slot)) return { ok: false, reason: '없는 자리예요', character };
  const next = migrateCharacter(character, ctx);
  const fallback = slot === 'hat' ? 'hat_none' : slot === 'accessory' ? 'acc_none' : DEFAULT_LOOK[slot];
  next.equipped[slot] = fallback;
  return { ok: true, reason: '', character: next, slot, id: fallback };
}

export function grantCosmetic(character, itemId) {
  const item = COSMETICS[itemId];
  if (!item) return { ok: false, reason: '없는 옷이에요', character };
  const next = migrateCharacter(character);
  if (item.unlock !== 'free') next.owned[itemId] = true;
  return { ok: true, reason: '', character: next };
}

export function grantPack(character, ids = CHAR_OUTFIT_ITEMS) {
  let next = migrateCharacter(character);
  for (const id of ids) {
    const r = grantCosmetic(next, id);
    if (r.ok) next = r.character;
  }
  return next;
}

export function buyCosmetic(character, itemId, gems, ctx = {}) {
  const item = COSMETICS[itemId];
  if (!item) return { ok: false, reason: '없는 옷이에요', character, gems };
  if (item.unlock !== 'gems' || !item.gems) return { ok: false, reason: '보석으로 살 수 없는 옷이에요', character, gems };
  const ownedCtx = { ...ctx, owned: { ...(character && character.owned), ...(ctx.owned || {}) } };
  if (isOwned(itemId, ownedCtx)) return { ok: false, reason: '이미 가지고 있는 옷이에요', character, gems };
  const have = Math.max(0, gems | 0);
  if (have < item.gems) {
    return { ok: false, reason: `💎 보석이 모자라요 · ${item.gems - have}개가 더 필요해요`, short: true, character, gems: have };
  }
  const granted = grantCosmetic(character, itemId);
  const worn = equipItem(granted.character, itemId, { ...ctx, owned: granted.character.owned });
  return {
    ok: true,
    reason: '',
    character: worn.character,
    gems: have - item.gems,
    spent: item.gems,
    id: itemId,
    message: `${item.icon} ${withJosa(item.name, 'eul')} 입고 저장했어요`,
  };
}

export function cosmeticDesc(id, playerName = '하나') {
  if (id === 'hat_straw') return `${withJosa(playerName || '하나', 'iga')} 처음부터 쓰던 밀짚모자`;
  return (COSMETICS[id] && COSMETICS[id].desc) || '';
}

export function cosmeticOffers(ctx = {}) {
  return COSMETIC_IDS.map((id) => {
    const d = COSMETICS[id];
    const owned = isOwned(id, ctx);
    let status = 'buy';
    let reason = '';
    if (owned) { status = 'owned'; reason = '보유 중'; }
    else if (d.unlock === 'free') { status = 'owned'; reason = '기본 옷'; }
    else if (d.unlock === 'play') { status = 'locked'; reason = playLockText(d); }
    else if (d.unlock === 'pack') { status = 'pack'; reason = '꾸러미 전용'; }
    else if (d.unlock === 'referral') { status = 'locked'; reason = '친구 초대로 받아요'; }
    return {
      spec: `cosmetic:${id}`, kind: 'cosmetic', group: 'character', id,
      slot: d.slot, icon: d.icon, name: d.name, desc: cosmeticDesc(id, ctx.playerName),
      gems: d.gems || 0, cost: 0, cashQty: 1, gemQty: 1, bonus: 0,
      unlock: d.unlock, status, reason,
    };
  });
}

export function findCosmeticOffer(spec, ctx = {}) {
  if (!spec || !String(spec).startsWith('cosmetic:')) return null;
  return cosmeticOffers(ctx).find((o) => o.spec === spec) || null;
}

export function characterContext(state = {}, ledger = {}) {
  return {
    level: state.level || 1,
    harvested: (state.stats && state.stats.harvested) || 0,
    sold: (state.stats && state.stats.sold) || 0,
    owned: (state.character && state.character.owned) || {},
    ledger: ledger || {},
  };
}

export function syncPlayUnlocks(character, ctx = {}) {
  const next = migrateCharacter(character, ctx);
  for (const [id, item] of Object.entries(COSMETICS)) {
    if (item.unlock === 'play' && playUnlocked(item, ctx)) next.owned[id] = true;
  }
  return next;
}
