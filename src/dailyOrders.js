// 오늘의 특별 주문. 현지 달력 날짜(YYYY-MM-DD)로 시드를 고정해 하루 1~2건을 만듭니다.
// 같은 날짜면 누가 열어도 같은 주문이고, 다음 날이면 완료 기록이 비워집니다.
// 보상은 기준 경매가보다 확실히 높고, 작은 보석 보너스가 붙습니다. 성장 배율은 없습니다.

import { FLOWERS, PLANTABLE, ORDER_CLIENTS } from './data.js';
import { MARKET_REF, won } from './economy.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function hashDateKey(dateKey) {
  const s = String(dateKey || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyDailySpecial() {
  return { date: '', done: [] };
}

export function normalizeDailySpecial(raw, today) {
  const day = DATE_RE.test(today) ? today : '';
  if (!raw || typeof raw !== 'object' || raw.date !== day) return { date: day, done: [] };
  const done = Array.isArray(raw.done) ? [...new Set(raw.done.filter((id) => typeof id === 'string' && id))] : [];
  return { date: day, done };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function generateDailyOrders(dateKey) {
  if (!DATE_RE.test(dateKey)) return [];
  const rng = mulberry32(hashDateKey(`kkotgil-daily-special:${dateKey}`));
  const count = rng() < 0.42 ? 1 : 2;
  const used = new Set();
  const orders = [];
  for (let i = 0; i < count; i++) {
    const client = pick(rng, ORDER_CLIENTS);
    const wantBouquet = rng() < 0.3;
    if (wantBouquet) {
      const gold = 52000 + Math.floor(rng() * 8) * 1000;
      orders.push({
        id: `${dateKey}-bq-${i}`,
        date: dateKey,
        type: 'bouquet',
        who: client.who,
        icon: client.icon,
        n: 1,
        gold,
        gems: 2,
      });
      continue;
    }
    let sp = pick(rng, PLANTABLE);
    let guard = 0;
    while (used.has(sp) && guard++ < PLANTABLE.length) sp = pick(rng, PLANTABLE);
    used.add(sp);
    const n = 3 + Math.floor(rng() * 3);
    const minQ = rng() < 0.5 ? 3 : 2;
    const base = (MARKET_REF[sp] || 6000) * n;
    const gold = Math.round((base * (minQ >= 3 ? 2.15 : 1.9)) / 1000) * 1000;
    orders.push({
      id: `${dateKey}-st-${i}`,
      date: dateKey,
      type: 'stems',
      who: client.who,
      icon: client.icon,
      sp,
      n,
      minQ,
      gold,
      gems: minQ >= 3 ? 2 : 1,
    });
  }
  return orders;
}

export function dailyOrdersFor(dateKey, save) {
  const state = normalizeDailySpecial(save, dateKey);
  return generateDailyOrders(dateKey).map((o) => ({ ...o, done: state.done.includes(o.id) }));
}

export function stemHave(bag, sp, minQ = 1) {
  let n = 0;
  for (const [k, it] of Object.entries(bag || {})) {
    const [id, q] = k.split(':');
    if (id === sp && +q >= minQ) n += it.n || 0;
  }
  return n;
}

export function orderHave(order, { bag = {}, bouquets = [] } = {}) {
  if (!order) return 0;
  if (order.type === 'bouquet') return (bouquets || []).length;
  return stemHave(bag, order.sp, order.minQ || 1);
}

export function canFulfillDailyOrder(order, inventory) {
  if (!order || order.done) return false;
  return orderHave(order, inventory) >= (order.n || 1);
}

export function readyDailyOrders(dateKey, save, inventory) {
  return dailyOrdersFor(dateKey, save).filter((o) => canFulfillDailyOrder(o, inventory));
}

export function fulfillDailyOrder(save, today, orderId, inventory) {
  const state = normalizeDailySpecial(save, today);
  const order = generateDailyOrders(today).find((o) => o.id === orderId);
  if (!order) return { ok: false, reason: 'missing', state };
  if (state.done.includes(order.id)) return { ok: false, reason: 'already', state, order };
  if (!canFulfillDailyOrder(order, inventory)) return { ok: false, reason: 'short', state, order };
  return {
    ok: true,
    order,
    gold: order.gold,
    gems: order.gems,
    state: { date: today, done: [...state.done, order.id] },
  };
}

export function dailyOrderNeedText(order) {
  if (!order) return '';
  if (order.type === 'bouquet') return '💐 꽃다발 1개';
  const f = FLOWERS[order.sp];
  const q = order.minQ >= 3 ? '★★★' : order.minQ >= 2 ? '★★ 이상' : '★ 이상';
  return `${f ? `${f.icon} ${f.name}` : order.sp} ${order.n}속 · ${q}`;
}

export function dailyOrdersHtml({ dateKey, save, inventory, remainText }) {
  const orders = dailyOrdersFor(dateKey, save);
  const cards = orders.map((o) => {
    const have = orderHave(o, inventory);
    const need = o.n || 1;
    const ready = canFulfillDailyOrder(o, inventory);
    const reward = `💰 ${won(o.gold)} · 💎 ${o.gems}`;
    const btn = o.done
      ? '<button class="daily-deliver" disabled>납품 완료</button>'
      : `<button class="daily-deliver" data-daily="${o.id}" ${ready ? '' : 'disabled'}>납품 (${have}/${need})</button>`;
    return `<div class="item daily-card${o.done ? ' done' : ready ? ' ready' : ''}">
      <div class="t">${o.icon} ${o.who}</div>
      <div class="d">${dailyOrderNeedText(o)}</div>
      <div class="d">가방 ${have}/${need}</div>
      <div class="row daily-reward"><b>${reward}</b></div>
      ${btn}
    </div>`;
  }).join('');
  return `<section class="daily-special">
    <div class="daily-head">
      <h3>🌟 오늘의 특별 주문</h3>
      <span class="muted">자정까지 ${remainText || ''}</span>
    </div>
    <p class="muted">현지 날짜마다 바뀌는 특별 주문이에요. 일반 주문보다 보상이 크고, 보석도 조금 드려요. 꽃은 가방에 있어야 납품할 수 있어요.</p>
    <div class="grid">${cards}</div>
  </section>`;
}
