// 상점 카탈로그: 씨앗·농자재·시설·꾸미기를 게임 머니와 보석으로 산다.
// 판매대(꽃 시장)는 시세·판매·꽃다발·주문·일꾼·시설 정비만 담당한다.
//
// 보석 가치 (현실 난이도 현금가 기준)
// - 소모품 기준선: 보석 1개 = 현금 4,000원어치. 보석으로 사면 수량이 +40% (5개 → 7개, 보너스 +2).
//   그래서 같은 보석으로 받는 현금 환산액은 약 5,400원 이상이다.
// - 시설: 보석 1개의 현금 환산액이 8,000원에서 시작해, 가장 비싼 시설은 80,000원까지 올라간다.
//   비싼 시설일수록 보석이 더 알차고, 어떤 시설도 보석으로만 잠그지 않는다.
// - 꾸미기: 능력과 무관. 보석 40(기존 가격) 또는 현금 24만 원. 한정 장식은 실물 결제 꾸러미 전용.
import { FLOWERS, PLANTABLE, EXPANSIONS, CARRIERS, TILLER, VINYL, scaledPrice } from './data.js';
import { DECORATIONS } from './iapProducts.js';
import { won } from './economy.js';
import { cosmeticOffers, findCosmeticOffer } from './character.js';
import { withJosa } from './josa.js';

export const GEM_BONUS_RATE = 0.4;
export const CONSUMABLE_BASE_QTY = 5;
export const CONSUMABLE_GOLD_PER_GEM = 4000;
export const FACILITY_GOLD_PER_GEM_LO = 8000;
export const FACILITY_GOLD_PER_GEM_HI = 80000;
const FACILITY_COST_LO = 30000;
const FACILITY_COST_HI = 50000000;
export const DECOR_CASH = 240000;
export const DECOR_GEMS = 40;

export const COOLER_BASE = 12000000;
export const COOLER_STEP = 4000000;
export const COOLER_MAX = 3;
export const COOLER_LEVEL = 3;
export const REINFORCE_COST = 3000000;

export const FENCE_COST = {
  wood: { name: '나무 울타리', icon: '🌳', cost: { base: 1500000, north: 1200000, south: 1200000, east: 1000000 } },
  electric: { name: '전기 울타리', icon: '⚡', cost: { base: 3500000, north: 3000000, south: 3000000, east: 2600000 } },
};
export const FENCE_PER_M = { wood: 50000, electric: 118000 };
export const CUSTOM_VINYL_PER_PLOT = 70000;
export const LAND_NAMES = { base: '앞마당 꽃밭', north: '북쪽 밭', south: '남쪽 밭', east: '동쪽 언덕 밭', custom: '직접 일군 밭' };

export const FACILITY_GROUPS = [
  ['land', '농장 확장'],
  ['carrier', '운반 도구'],
  ['tiller', '농기계'],
  ['cooler', '저장고'],
  ['vinyl', '비닐 터널'],
  ['fence', '울타리'],
  ['reinf', '태풍 대비'],
];

const SUPPLY_DEFS = [
  { id: 'fert', icon: '🧪', name: '비료', desc: '수확 +2속', cash: 25000 },
  { id: 'tonic', icon: '💚', name: '영양제', desc: '성장 +1일', cash: 35000 },
  { id: 'spray', icon: '🧴', name: '농약', desc: '치료와 3일 예방', cash: 45000 },
];

export function gemBonus(baseQty = CONSUMABLE_BASE_QTY) {
  const bonus = Math.max(1, Math.round(baseQty * GEM_BONUS_RATE));
  return { bonus, qty: baseQty + bonus };
}

export function consumableGemPrice(cash) {
  return Math.max(1, Math.round(cash / CONSUMABLE_GOLD_PER_GEM));
}

const SUPPLY_BONUS = gemBonus(CONSUMABLE_BASE_QTY);
export const SUPPLIES = SUPPLY_DEFS.map((s) => ({
  ...s,
  cashQty: CONSUMABLE_BASE_QTY,
  gems: consumableGemPrice(s.cash),
  gemBase: CONSUMABLE_BASE_QTY,
  gemQty: SUPPLY_BONUS.qty,
  bonus: SUPPLY_BONUS.bonus,
}));

export function facilityGoldPerGem(wonCost) {
  const t = (Math.log10(Math.max(wonCost, FACILITY_COST_LO)) - Math.log10(FACILITY_COST_LO))
    / (Math.log10(FACILITY_COST_HI) - Math.log10(FACILITY_COST_LO));
  const clamped = Math.min(1, Math.max(0, t));
  return FACILITY_GOLD_PER_GEM_LO * (FACILITY_GOLD_PER_GEM_HI / FACILITY_GOLD_PER_GEM_LO) ** clamped;
}

export function gemsForFacilityCost(wonCost) {
  if (!wonCost || wonCost <= 0) return 0;
  return Math.max(1, Math.floor(wonCost / facilityGoldPerGem(wonCost)));
}

export function freshGemContext() {
  return {
    gold: 0, gems: 0, seeds: {}, tonic: 0, fert: 0, pesticide: 0,
    level: 1, owned: {}, carrier: 'small', tiller: false, machinery: 0,
    coolers: 0, vinyl: {}, fences: {}, ghReinforced: {},
    customCount: 0, customPerimeter: 0, decor: {}, season: 0,
    harvested: 0, sold: 0, cosmetics: {}, characterOwned: {}, playerName: '하나',
  };
}

export function marketTabs({ wear = false, orders = 0, facAlerts = 0, specialReady = false } = {}) {
  const tabs = [
    ['price', '경매 시세'],
    ['sell', '판매'],
    ['workers', '일꾼'],
  ];
  if (wear) tabs.push(['facility', facAlerts ? `시설 ⚠️${facAlerts}` : '시설']);
  tabs.push(['bouquet', '꽃다발'], ['orders', `주문 (${orders})${specialReady ? ' ✨' : ''}`]);
  return tabs;
}

export const MARKET_TAB_IDS = ['price', 'sell', 'workers', 'facility', 'bouquet', 'orders'];

function haveSupply(ctx, id) {
  if (id === 'fert') return ctx.fert || 0;
  if (id === 'tonic') return ctx.tonic || 0;
  return ctx.pesticide || 0;
}

export function seedOffers(ctx = freshGemContext()) {
  const bonus = gemBonus(CONSUMABLE_BASE_QTY);
  return PLANTABLE.map((id) => {
    const f = FLOWERS[id];
    const cash5 = f.seed * CONSUMABLE_BASE_QTY;
    return {
      spec: `seed:${id}`, kind: 'seed', id, icon: f.icon, name: f.name,
      desc: f.tip, unit: f.seed, seasons: f.seasons,
      inSeason: f.seasons.includes(ctx.season ?? 0),
      ownedQty: (ctx.seeds && ctx.seeds[id]) || 0,
      cashPacks: [{ n: 1, cash: f.seed }, { n: CONSUMABLE_BASE_QTY, cash: cash5 }],
      cost: f.seed, cashQty: 1,
      gems: consumableGemPrice(cash5), gemBase: CONSUMABLE_BASE_QTY,
      gemQty: bonus.qty, bonus: bonus.bonus,
      status: 'buy', reason: '', group: 'seed',
    };
  });
}

export function supplyOffers(ctx = freshGemContext()) {
  return SUPPLIES.map((s) => ({
    spec: `supply:${s.id}`, kind: 'supply', id: s.id, icon: s.icon,
    name: s.name, desc: s.desc, ownedQty: haveSupply(ctx, s.id),
    cost: s.cash, cashQty: s.cashQty,
    gems: s.gems, gemBase: s.gemBase, gemQty: s.gemQty, bonus: s.bonus,
    status: 'buy', reason: '', group: 'supply',
  }));
}

function facilityOffer(base, status, reason) {
  const gems = gemsForFacilityCost(base.cost);
  return {
    ...base,
    gems,
    gemQty: 1,
    bonus: 0,
    cashQty: 1,
    status,
    reason: status === 'buy' ? '' : reason,
  };
}

export function facilityOffers(ctx = freshGemContext()) {
  const out = [];
  for (const e of EXPANSIONS) {
    const reqOk = !e.req || ctx.owned[e.req];
    const reqName = e.req ? EXPANSIONS.find((x) => x.id === e.req).name : '';
    let status = 'buy';
    let reason = '';
    if (ctx.owned[e.id]) { status = 'owned'; reason = '보유 중'; }
    else if (!reqOk) { status = 'locked'; reason = `${reqName} 먼저`; }
    else if (ctx.level < e.level) { status = 'locked'; reason = `Lv.${e.level} 필요`; }
    out.push(facilityOffer({
      spec: `land:${e.id}`, kind: 'land', group: 'land', id: e.id, icon: e.icon, name: e.name, desc: e.desc,
      cost: e.cost, level: e.level,
    }, status, reason));
  }
  const carrierIdx = Math.max(0, CARRIERS.findIndex((c) => c.id === ctx.carrier));
  CARRIERS.forEach((c, i) => {
    if (!c.cost) return;
    let status = 'buy';
    let reason = '';
    if (i <= carrierIdx) { status = 'owned'; reason = '보유 중'; }
    else if (ctx.level < c.level) { status = 'locked'; reason = `Lv.${c.level} 필요`; }
    out.push(facilityOffer({
      spec: `carrier:${c.id}`, kind: 'carrier', group: 'carrier', id: c.id, icon: c.icon, name: c.name,
      desc: `${c.desc} · ${c.cap}속`, cost: c.cost, level: c.level,
    }, status, reason));
  });
  {
    let status = 'buy';
    let reason = '';
    if (ctx.tiller) { status = 'owned'; reason = '보유 중'; }
    else if (ctx.level < TILLER.level) { status = 'locked'; reason = `Lv.${TILLER.level} 필요`; }
    else if ((ctx.machinery || 0) < 1) { status = 'locked'; reason = '기계 조작 1단계 필요'; }
    out.push(facilityOffer({
      spec: 'tiller', kind: 'tiller', group: 'tiller', id: 'tiller', icon: '🚜', name: TILLER.name,
      desc: '시든 꽃을 한꺼번에 갈아엎는 보행형 경운기', cost: TILLER.cost, level: TILLER.level,
    }, status, reason));
  }
  {
    const n = ctx.coolers || 0;
    let status = 'buy';
    let reason = '';
    if (n >= COOLER_MAX) { status = 'max'; reason = '최대'; }
    else if (ctx.level < COOLER_LEVEL) { status = 'locked'; reason = `Lv.${COOLER_LEVEL} 필요`; }
    const cost = scaledPrice(COOLER_BASE + n * COOLER_STEP);
    out.push(facilityOffer({
      spec: 'cooler', kind: 'cooler', group: 'cooler', id: 'cooler', icon: '🏭',
      name: `저온 저장고 ${n + 2}호`,
      desc: `용량 +250속 · ${n}/${COOLER_MAX}동 · 자리를 고른 뒤에 결제해요`,
      cost, level: COOLER_LEVEL,
    }, status, reason));
  }
  const vinylLands = [...Object.keys(VINYL), ...(ctx.customCount > 0 ? ['custom'] : [])];
  for (const land of vinylLands) {
    const cost = land === 'custom' ? scaledPrice(CUSTOM_VINYL_PER_PLOT * Math.max(1, ctx.customCount)) : VINYL[land].cost;
    const name = land === 'custom' ? LAND_NAMES.custom : VINYL[land].name;
    let status = 'buy';
    let reason = '';
    if (ctx.vinyl[land]) { status = 'owned'; reason = '보유 중'; }
    else if (land !== 'base' && land !== 'custom' && !ctx.owned[land]) { status = 'locked'; reason = '땅을 먼저 사세요'; }
    out.push(facilityOffer({
      spec: `vinyl:${land}`, kind: 'vinyl', group: 'vinyl', id: land, icon: '⛺', name: `${name} 비닐 터널`,
      desc: '겨울에 노지 꽃이 얼지 않아요', cost,
    }, status, reason));
  }
  const fenceLands = ['base', ...['north', 'south', 'east'].filter((id) => ctx.owned[id]), ...(ctx.customCount > 0 ? ['custom'] : [])];
  for (const land of fenceLands) {
    for (const kind of ['wood', 'electric']) {
      const meta = FENCE_COST[kind];
      const raw = land === 'custom' ? (ctx.customPerimeter || 0) * FENCE_PER_M[kind] : meta.cost[land];
      const cost = scaledPrice(raw);
      if (!cost) continue;
      const current = ctx.fences[land];
      let status = 'buy';
      let reason = '';
      if (current === 'electric' || (current === 'wood' && kind === 'wood')) { status = 'owned'; reason = '보유 중'; }
      out.push(facilityOffer({
        spec: `fence:${land}:${kind}`, kind: 'fence', group: 'fence', id: land, fence: kind, icon: meta.icon,
        name: `${LAND_NAMES[land]} ${meta.name}`,
        desc: kind === 'electric' ? '고라니와 멧돼지를 막아요' : '고라니를 막아요',
        cost,
      }, status, reason));
    }
  }
  for (const id of ['gh1', 'gh2']) {
    if (!ctx.owned[id]) continue;
    const locked = !!ctx.ghReinforced[id];
    out.push(facilityOffer({
      spec: `reinf:${id}`, kind: 'reinf', group: 'reinf', id, icon: '🛡️',
      name: `${id === 'gh1' ? '온실 1호' : '온실 2호'} 골조 보강`,
      desc: '태풍에 덜 부서져요', cost: scaledPrice(REINFORCE_COST),
    }, locked ? 'owned' : 'buy', locked ? '보유 중' : ''));
  }
  return out.filter((o) => o.gems > 0 && o.cost > 0);
}

export function decorOffers(ctx = freshGemContext()) {
  return Object.entries(DECORATIONS).map(([id, d]) => {
    const owned = !!(ctx.decor || {})[id];
    const packOnly = !d.gems;
    let status = 'buy';
    let reason = '';
    if (owned) { status = 'owned'; reason = '보유 중'; }
    else if (packOnly) { status = 'pack'; reason = '꾸러미 전용'; }
    return {
      spec: `decor:${id}`, kind: 'decor', group: 'decor', id, icon: d.icon, name: d.name, desc: d.desc,
      gems: d.gems || 0, cost: packOnly ? 0 : DECOR_CASH, cashQty: 1, gemQty: 1, bonus: 0,
      status, reason,
    };
  });
}

export function characterCosmeticOffers(ctx = freshGemContext()) {
  return cosmeticOffers({
    level: ctx.level || 1,
    harvested: ctx.harvested || 0,
    sold: ctx.sold || 0,
    owned: ctx.characterOwned || {},
    ledger: ctx.cosmetics || {},
    playerName: ctx.playerName || '하나',
  });
}

export function findOffer(spec, ctx = freshGemContext()) {
  const all = [...seedOffers(ctx), ...supplyOffers(ctx), ...facilityOffers(ctx), ...decorOffers(ctx), ...characterCosmeticOffers(ctx)];
  return all.find((o) => o.spec === spec) || findCosmeticOffer(spec, ctx) || null;
}

function cashPack(offer, packN) {
  if (offer.cashPacks) {
    const n = packN == null ? offer.cashPacks[0].n : packN;
    return offer.cashPacks.find((p) => p.n === n) || null;
  }
  if (!offer.cost) return null;
  return { n: offer.cashQty || 1, cash: offer.cost };
}

export function shortfallText(have, need) {
  return `💎 보석이 모자라요 · ${need - have}개가 더 필요해요`;
}

export function evaluateOffer(offer, wallet, currency = 'gems', packN = null) {
  if (!offer) return { ok: false, reason: '없는 상품이에요' };
  if (offer.status !== 'buy') return { ok: false, reason: offer.reason || '지금은 살 수 없어요' };
  const w = typeof wallet === 'number' ? { gold: 0, gems: wallet } : (wallet || {});
  if (currency === 'cash') {
    const pack = cashPack(offer, packN);
    if (!pack) return { ok: false, reason: '현금으로 살 수 없는 상품이에요' };
    const have = w.gold || 0;
    if (have < pack.cash) {
      return { ok: false, reason: `💰 돈이 모자라요 · ${won(pack.cash - have)} 더 필요해요`, short: true, cash: pack.cash };
    }
    return { ok: true, reason: '', cash: pack.cash, qty: pack.n, bonus: 0, currency: 'cash' };
  }
  if (!offer.gems) return { ok: false, reason: '보석으로 살 수 없는 상품이에요' };
  const have = w.gems || 0;
  if (have < offer.gems) return { ok: false, reason: shortfallText(have, offer.gems), short: true };
  return {
    ok: true, reason: '', gems: offer.gems, qty: offer.gemQty || 1, bonus: offer.bonus || 0, currency: 'gems',
  };
}

function successMessage(offer, currency, qty, bonus) {
  if (offer.kind === 'cooler') {
    return currency === 'gems'
      ? `💎 ${offer.gems}개로 저온 저장고 자리를 고르세요. 짓기 전에는 보석을 쓰지 않아요`
      : '🏭 저온 저장고 지을 곳을 고르세요. 짓기 전에는 돈을 내지 않아요';
  }
  if (offer.kind === 'seed' || offer.kind === 'supply') {
    const extra = bonus ? ` · 보너스 +${bonus}` : '';
    return `${offer.icon} ${offer.name} ${qty}개${extra}`;
  }
  if (offer.kind === 'decor') return `${offer.icon} ${withJosa(offer.name, 'eul')} 받았어요`;
  if (offer.kind === 'cosmetic') return `${offer.icon} ${withJosa(offer.name, 'eul')} 옷장에 넣었어요`;
  return `${offer.icon} ${offer.name} 구입`;
}

export function purchase(state, spec, currency = 'gems', packN = null) {
  const offer = findOffer(spec, state);
  const check = evaluateOffer(offer, state, currency, packN);
  if (!check.ok) return { ...check, state };
  const grant = {
    kind: offer.kind, id: offer.id, qty: check.qty, bonus: check.bonus || 0, fence: offer.fence || null,
  };
  const result = {
    ok: true,
    reason: '',
    currency,
    cash: check.cash || 0,
    gems: check.gems || 0,
    qty: check.qty,
    bonus: check.bonus || 0,
    grant,
    pending: offer.kind === 'cooler' ? 'place' : null,
    message: successMessage(offer, currency, check.qty, check.bonus || 0),
  };
  return result;
}

export function applyGrant(state, result) {
  const next = JSON.parse(JSON.stringify(state));
  if (!result?.ok || result.pending) return next;
  if (result.currency === 'cash') next.gold = (next.gold || 0) - result.cash;
  else next.gems = (next.gems || 0) - result.gems;
  const g = result.grant;
  if (g.kind === 'seed') next.seeds[g.id] = (next.seeds[g.id] || 0) + g.qty;
  else if (g.kind === 'supply') {
    if (g.id === 'tonic') next.tonic = (next.tonic || 0) + g.qty;
    else if (g.id === 'fert') next.fert = (next.fert || 0) + g.qty;
    else next.pesticide = (next.pesticide || 0) + g.qty;
  } else if (g.kind === 'land') next.owned[g.id] = true;
  else if (g.kind === 'carrier') next.carrier = g.id;
  else if (g.kind === 'tiller') next.tiller = true;
  else if (g.kind === 'vinyl') next.vinyl[g.id] = true;
  else if (g.kind === 'fence') next.fences[g.id] = g.fence;
  else if (g.kind === 'reinf') next.ghReinforced[g.id] = true;
  else if (g.kind === 'decor') next.decor[g.id] = true;
  else if (g.kind === 'cosmetic') {
    next.characterOwned = { ...(next.characterOwned || {}), [g.id]: true };
    next.cosmetics = { ...(next.cosmetics || {}), [g.id]: true };
  }
  return next;
}

function goldPerGem(cashValue, gems) {
  return gems ? Math.round(cashValue / gems) : 0;
}

export function rebalanceRows() {
  const rows = [];
  for (const o of seedOffers()) {
    const pack = o.cashPacks.find((p) => p.n === CONSUMABLE_BASE_QTY);
    rows.push({
      category: '씨앗', item: o.name, cash: pack.cash, cashQty: pack.n,
      gems: o.gems, gemQty: o.gemQty, bonus: o.bonus,
      goldPerGem: goldPerGem(o.unit * o.gemQty, o.gems),
    });
  }
  for (const o of supplyOffers()) {
    rows.push({
      category: '농자재', item: o.name, cash: o.cost, cashQty: o.cashQty,
      gems: o.gems, gemQty: o.gemQty, bonus: o.bonus,
      goldPerGem: goldPerGem((o.cost / o.cashQty) * o.gemQty, o.gems),
    });
  }
  const rich = {
    ...freshGemContext(),
    level: 99,
    machinery: 3,
    owned: Object.fromEntries(EXPANSIONS.map((e) => [e.id, true])),
    carrier: 'small',
    customCount: 0,
  };
  for (const o of facilityOffers(rich)) {
    rows.push({
      category: '시설', item: o.name, cash: o.cost, cashQty: 1,
      gems: o.gems, gemQty: 1, bonus: 0,
      goldPerGem: goldPerGem(o.cost, o.gems),
    });
  }
  for (const o of decorOffers()) {
    if (!o.gems) continue;
    rows.push({
      category: '꾸미기', item: o.name, cash: o.cost, cashQty: 1,
      gems: o.gems, gemQty: 1, bonus: 0,
      goldPerGem: goldPerGem(o.cost, o.gems),
    });
  }
  return rows;
}
