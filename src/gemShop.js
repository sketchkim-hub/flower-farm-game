// 보석으로 사는 물건. 씨앗은 현금으로 쉽게 사므로 빼고,
// 꾸미기 장식·농자재·현실 현금가 100만 원 이상의 시설만 둡니다.
// 보석으로만 사는 능력 아이템은 없습니다. 장식은 개당 40보석 그대로입니다.
import { EXPANSIONS, CARRIERS, TILLER, VINYL } from './data.js';

// 현금 상점과 같은 수량(5개). 실제 결제액은 비료 2.5만·영양제 3.5만·농약 4.5만 원.
// 5개 묶음이라 보석 10·12·15로 두었습니다.
export const SUPPLIES = [
  { id: 'fert', icon: '🧪', name: '비료 5포', desc: '수확 +2속 · 꽃 시장과 같은 5포', qty: 5, gems: 10 },
  { id: 'tonic', icon: '💚', name: '영양제 5병', desc: '성장 +1일 · 꽃 시장과 같은 5병', qty: 5, gems: 12 },
  { id: 'spray', icon: '🧴', name: '농약 5병', desc: '치료와 3일 예방 · 꽃 시장과 같은 5병', qty: 5, gems: 15 },
];

// 시설 보석가: 현실 기준 현금가를 20~60보석으로 나눔.
// 보석 상점에는 100만 원 이상만 올립니다 (큰 꽃바구니 3만·손수레 15만·꽃 카트 60만 원은 제외).
const COST_LO = 30000;
const COST_HI = 50000000;
export const FACILITY_GEM_MIN_WON = 1000000;
export function gemsForFacilityCost(won) {
  const t = (Math.log10(won) - Math.log10(COST_LO)) / (Math.log10(COST_HI) - Math.log10(COST_LO));
  const clamped = Math.min(1, Math.max(0, t));
  return Math.round(20 + clamped * 40);
}

export const COOLER_BASE = 12000000;
export const COOLER_STEP = 4000000;
export const COOLER_MAX = 3;
export const COOLER_LEVEL = 3;
export const REINFORCE_COST = 3000000;

// main.js 의 울타리 현금가와 같음 (현실 기준, 난이도 할인은 보석가에 넣지 않음)
export const FENCE_COST = {
  wood: { name: '나무 울타리', icon: '🪵', cost: { base: 1500000, north: 1200000, south: 1200000, east: 1000000 } },
  electric: { name: '전기 울타리', icon: '⚡', cost: { base: 3500000, north: 3000000, south: 3000000, east: 2600000 } },
};
export const FENCE_PER_M = { wood: 50000, electric: 118000 };
export const CUSTOM_VINYL_PER_PLOT = 70000;
export const LAND_NAMES = { base: '앞마당 꽃밭', north: '북쪽 밭', south: '남쪽 밭', east: '동쪽 언덕 밭', custom: '직접 일군 밭' };

export function freshGemContext() {
  return {
    seeds: {}, tonic: 0, fert: 0, pesticide: 0,
    level: 1, owned: {}, carrier: 'small', tiller: false, machinery: 0,
    coolers: 0, vinyl: {}, fences: {}, ghReinforced: {},
    customCount: 0, customPerimeter: 0,
  };
}

export function shortfallText(have, need) {
  return `💎 보석이 모자라요 · ${need - have}개가 더 필요해요`;
}

export function supplyOffers(ctx = freshGemContext()) {
  const have = { fert: ctx.fert || 0, tonic: ctx.tonic || 0, spray: ctx.pesticide || 0 };
  return SUPPLIES.map((s) => ({
    spec: `supply:${s.id}`, kind: 'supply', id: s.id, icon: s.icon,
    name: s.name, desc: `${s.desc} · 보유 ${have[s.id]}`,
    qty: s.qty, gems: s.gems, status: 'buy', reason: '',
    bought: `${s.icon} ${s.name} 구입`,
  }));
}

function offer(base, status, reason) {
  if (base.cost < FACILITY_GEM_MIN_WON) return null;
  return { ...base, gems: gemsForFacilityCost(base.cost), status, reason: status === 'buy' ? '' : reason };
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
    out.push(offer({
      spec: `land:${e.id}`, kind: 'land', id: e.id, icon: e.icon, name: e.name, desc: e.desc,
      cost: e.cost, bought: `${e.icon} ${e.name} 구입`,
    }, status, reason));
  }
  const carrierIdx = Math.max(0, CARRIERS.findIndex((c) => c.id === ctx.carrier));
  CARRIERS.forEach((c, i) => {
    if (!c.cost) return;
    let status = 'buy';
    let reason = '';
    if (i <= carrierIdx) { status = 'owned'; reason = '보유 중'; }
    else if (ctx.level < c.level) { status = 'locked'; reason = `Lv.${c.level} 필요`; }
    out.push(offer({
      spec: `carrier:${c.id}`, kind: 'carrier', id: c.id, icon: c.icon, name: c.name,
      desc: `${c.desc} · ${c.cap}속`, cost: c.cost,
      bought: `${c.icon} ${c.name} 구입`,
    }, status, reason));
  });
  {
    let status = 'buy';
    let reason = '';
    if (ctx.tiller) { status = 'owned'; reason = '보유 중'; }
    else if (ctx.level < TILLER.level) { status = 'locked'; reason = `Lv.${TILLER.level} 필요`; }
    else if ((ctx.machinery || 0) < 1) { status = 'locked'; reason = '기계 조작 1단계 필요'; }
    out.push(offer({
      spec: 'tiller', kind: 'tiller', id: 'tiller', icon: '🚜', name: TILLER.name,
      desc: '시든 꽃을 한꺼번에 갈아엎는 보행형 경운기', cost: TILLER.cost,
      bought: '🚜 관리기 구입',
    }, status, reason));
  }
  {
    const n = ctx.coolers || 0;
    let status = 'buy';
    let reason = '';
    if (n >= COOLER_MAX) { status = 'max'; reason = '최대'; }
    else if (ctx.level < COOLER_LEVEL) { status = 'locked'; reason = `Lv.${COOLER_LEVEL} 필요`; }
    const cost = COOLER_BASE + n * COOLER_STEP;
    out.push(offer({
      spec: 'cooler', kind: 'cooler', id: 'cooler', icon: '🏭',
      name: `저온 저장고 ${n + 2}호`,
      desc: `용량 +250속 · ${n}/${COOLER_MAX}동 · 자리를 고른 뒤에 보석을 써요`,
      cost,
      bought: '🏭 저온 저장고 자리를 고르세요',
    }, status, reason));
  }
  const vinylLands = [...Object.keys(VINYL), ...(ctx.customCount > 0 ? ['custom'] : [])];
  for (const land of vinylLands) {
    const cost = land === 'custom' ? CUSTOM_VINYL_PER_PLOT * Math.max(1, ctx.customCount) : VINYL[land].cost;
    const name = land === 'custom' ? LAND_NAMES.custom : VINYL[land].name;
    let status = 'buy';
    let reason = '';
    if (ctx.vinyl[land]) { status = 'owned'; reason = '보유 중'; }
    else if (land !== 'base' && land !== 'custom' && !ctx.owned[land]) { status = 'locked'; reason = '땅을 먼저 사세요'; }
    out.push(offer({
      spec: `vinyl:${land}`, kind: 'vinyl', id: land, icon: '🛖', name: `${name} 비닐 터널`,
      desc: '겨울에 노지 꽃이 얼지 않아요', cost,
      bought: `🛖 ${name} 비닐 터널 구입`,
    }, status, reason));
  }
  const fenceLands = ['base', ...['north', 'south', 'east'].filter((id) => ctx.owned[id]), ...(ctx.customCount > 0 ? ['custom'] : [])];
  for (const land of fenceLands) {
    for (const kind of ['wood', 'electric']) {
      const meta = FENCE_COST[kind];
      const cost = land === 'custom' ? (ctx.customPerimeter || 0) * FENCE_PER_M[kind] : meta.cost[land];
      if (!cost) continue;
      const current = ctx.fences[land];
      let status = 'buy';
      let reason = '';
      if (current === 'electric' || (current === 'wood' && kind === 'wood')) { status = 'owned'; reason = '보유 중'; }
      out.push(offer({
        spec: `fence:${land}:${kind}`, kind: 'fence', id: land, fence: kind, icon: meta.icon,
        name: `${LAND_NAMES[land]} ${meta.name}`,
        desc: kind === 'electric' ? '고라니와 멧돼지를 막아요' : '고라니를 막아요',
        cost,
        bought: `${meta.icon} ${LAND_NAMES[land]} ${meta.name} 구입`,
      }, status, reason));
    }
  }
  for (const id of ['gh1', 'gh2']) {
    if (!ctx.owned[id]) continue;
    const locked = !!ctx.ghReinforced[id];
    out.push(offer({
      spec: `reinf:${id}`, kind: 'reinf', id, icon: '🛡️',
      name: `${id === 'gh1' ? '온실 1호' : '온실 2호'} 골조 보강`,
      desc: '태풍에 덜 부서져요', cost: REINFORCE_COST,
      bought: `🛡️ ${id === 'gh1' ? '온실 1호' : '온실 2호'} 보강`,
    }, locked ? 'owned' : 'buy', locked ? '보유 중' : ''));
  }
  return out.filter(Boolean);
}

export function findOffer(spec, ctx = freshGemContext()) {
  const all = [...supplyOffers(ctx), ...facilityOffers(ctx)];
  return all.find((o) => o.spec === spec) || null;
}

export function evaluateOffer(offer, gems) {
  if (!offer) return { ok: false, reason: '없는 상품이에요' };
  if (offer.status !== 'buy') return { ok: false, reason: offer.reason || '지금은 살 수 없어요' };
  if ((gems || 0) < offer.gems) return { ok: false, reason: shortfallText(gems || 0, offer.gems), short: true };
  return { ok: true, reason: '' };
}
