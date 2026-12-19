import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_REF } from './economy.js';
import {
  generateDailyOrders, dailyOrdersFor, normalizeDailySpecial, emptyDailySpecial,
  canFulfillDailyOrder, fulfillDailyOrder, readyDailyOrders, dailyOrdersHtml, stemHave,
} from './dailyOrders.js';

test('daily special orders are deterministic for a local date', () => {
  const a = generateDailyOrders('2026-12-19');
  const b = generateDailyOrders('2026-12-19');
  assert.deepEqual(a, b);
  assert.ok(a.length === 1 || a.length === 2);
  for (const o of a) {
    assert.equal(o.date, '2026-12-19');
    assert.ok(o.gold > 0);
    assert.ok(o.gems >= 1);
    if (o.type === 'stems') {
      assert.ok(o.n >= 3 && o.n <= 5);
      assert.ok(o.gold > MARKET_REF[o.sp] * o.n);
    } else {
      assert.equal(o.type, 'bouquet');
      assert.ok(o.gold >= 52000);
    }
  }
});

test('different local dates can produce different special orders', () => {
  const keys = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
  const sigs = keys.map((k) => JSON.stringify(generateDailyOrders(k).map((o) => [o.type, o.sp, o.n, o.gold, o.who])));
  assert.ok(new Set(sigs).size >= 2);
  assert.equal(generateDailyOrders('bad').length, 0);
});

test('legacy saves start with no completed daily orders', () => {
  assert.deepEqual(normalizeDailySpecial(undefined, '2026-12-19'), { date: '2026-12-19', done: [] });
  assert.deepEqual(normalizeDailySpecial({ date: '2026-12-18', done: ['old'] }, '2026-12-19'), { date: '2026-12-19', done: [] });
  const kept = normalizeDailySpecial({ date: '2026-12-19', done: ['2026-12-19-st-0', '2026-12-19-st-0'] }, '2026-12-19');
  assert.deepEqual(kept.done, ['2026-12-19-st-0']);
});

test('daily orders reset completion on the next local date', () => {
  const today = '2026-12-19';
  const order = generateDailyOrders(today)[0];
  const inventory = order.type === 'bouquet'
    ? { bag: {}, bouquets: [20000] }
    : { bag: { [`${order.sp}:${order.minQ}`]: { n: order.n, fresh: 100 } }, bouquets: [] };
  const first = fulfillDailyOrder(emptyDailySpecial(), today, order.id, inventory);
  assert.equal(first.ok, true);
  assert.equal(first.gold, order.gold);
  assert.equal(first.gems, order.gems);
  const again = fulfillDailyOrder(first.state, today, order.id, inventory);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already');
  const tomorrow = dailyOrdersFor('2026-12-20', first.state);
  assert.equal(tomorrow.every((o) => o.done === false), true);
});

test('fulfillment checks bag inventory and rejects a short bag', () => {
  const today = '2026-12-19';
  const order = generateDailyOrders(today).find((o) => o.type === 'stems') || generateDailyOrders(today)[0];
  if (order.type === 'stems') {
    assert.equal(stemHave({ [`${order.sp}:1`]: { n: 9 } }, order.sp, order.minQ), order.minQ > 1 ? 0 : 9);
    const short = { bag: { [`${order.sp}:${order.minQ}`]: { n: order.n - 1, fresh: 100 } }, bouquets: [] };
    assert.equal(canFulfillDailyOrder(order, short), false);
    const fail = fulfillDailyOrder(emptyDailySpecial(), today, order.id, short);
    assert.equal(fail.ok, false);
    assert.equal(fail.reason, 'short');
    const readyBag = { bag: { [`${order.sp}:${order.minQ}`]: { n: order.n, fresh: 100 } }, bouquets: [] };
    assert.equal(readyDailyOrders(today, emptyDailySpecial(), readyBag).some((o) => o.id === order.id), true);
  } else {
    const short = { bag: {}, bouquets: [] };
    assert.equal(canFulfillDailyOrder(order, short), false);
    const ready = { bag: {}, bouquets: [18000] };
    assert.equal(canFulfillDailyOrder(order, ready), true);
  }
});

test('the market stand section shows remaining time, inventory, and delivery', () => {
  const html = dailyOrdersHtml({
    dateKey: '2026-12-19',
    save: emptyDailySpecial(),
    inventory: { bag: {}, bouquets: [] },
    remainText: '3시간 10분',
  });
  assert.match(html, /오늘의 특별 주문/);
  assert.match(html, /자정까지 3시간 10분/);
  assert.match(html, /납품/);
  assert.match(html, /💎/);
});
