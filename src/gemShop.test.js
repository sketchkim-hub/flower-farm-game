import test from 'node:test';
import assert from 'node:assert/strict';
import { DECORATIONS } from './iapProducts.js';
import {
  SUPPLIES, gemsForFacilityCost, FACILITY_GEM_MIN_WON,
  supplyOffers, facilityOffers, findOffer, evaluateOffer, freshGemContext,
  COOLER_MAX,
} from './gemShop.js';

test('seeds are not sold for gems', () => {
  assert.equal(findOffer('seed:tulip'), null);
  assert.equal(findOffer('seed:rose'), null);
});

test('supplies are the same 5-packs as the cash shop, from 10 to 15 gems', () => {
  assert.deepEqual(SUPPLIES.map((s) => [s.id, s.qty, s.gems]), [
    ['fert', 5, 10],
    ['tonic', 5, 12],
    ['spray', 5, 15],
  ]);
  for (const s of supplyOffers()) assert.equal(s.status, 'buy');
});

test('decorations stay 40 gems and no gem offer grants cash', () => {
  for (const d of Object.values(DECORATIONS)) {
    if (d.gems) assert.equal(d.gems, 40);
  }
  for (const o of [...supplyOffers(), ...facilityOffers()]) assert.equal(o.gold, undefined);
});

test('a supply purchase is refused when gems are short', () => {
  const spray = findOffer('supply:spray');
  assert.equal(evaluateOffer(spray, 15).ok, true);
  const poor = evaluateOffer(spray, 14);
  assert.equal(poor.ok, false);
  assert.equal(poor.short, true);
  assert.match(poor.reason, /1개가 더 필요해요/);
  assert.equal(evaluateOffer(findOffer('supply:fert'), 10).ok, true);
  assert.equal(evaluateOffer(findOffer('supply:tonic'), 11).short, true);
});

test('only facilities costing at least 1,000,000 won are sold for gems', () => {
  assert.equal(FACILITY_GEM_MIN_WON, 1000000);
  assert.equal(gemsForFacilityCost(50000000), 60);
  const rich = { ...freshGemContext(), level: 8, machinery: 3, owned: { gh1: true, gh1b: true, gh2: true, north: true, south: true, east: true }, customCount: 10, customPerimeter: 10 };
  const specs = facilityOffers(rich).map((o) => o.spec);
  for (const cheap of ['carrier:basket', 'carrier:barrow', 'carrier:cart']) {
    assert.equal(specs.includes(cheap), false, cheap);
    assert.equal(findOffer(cheap, rich), null);
  }
  assert.ok(specs.includes('carrier:ecart'));
  assert.ok(specs.includes('tiller'));
  assert.ok(specs.includes('land:gh1'));
  assert.ok(specs.includes('land:gh2'));
  assert.ok(specs.includes('vinyl:east'));
  assert.ok(specs.includes('fence:east:wood'));
  assert.equal(findOffer('vinyl:custom', rich), null);
  assert.equal(findOffer('fence:custom:wood', rich), null);
  const big = { ...rich, customCount: 15, customPerimeter: 20 };
  assert.equal(findOffer('vinyl:custom', big).status, 'buy');
  assert.equal(findOffer('fence:custom:wood', big).status, 'buy');
  for (const o of facilityOffers(big)) {
    assert.ok(o.cost >= FACILITY_GEM_MIN_WON, o.spec);
    assert.ok(o.gems >= 20 && o.gems <= 60, `${o.spec} ${o.gems}`);
  }
  assert.equal(findOffer('land:gh2', { ...freshGemContext(), level: 8, owned: { gh1b: true } }).gems, 60);
});

test('facility gates match cash: level, prerequisite, ownership, and max count', () => {
  const fresh = freshGemContext();
  assert.equal(findOffer('land:north', fresh).status, 'locked');
  assert.equal(findOffer('land:north', fresh).reason, 'Lv.2 필요');
  assert.match(findOffer('land:gh2', fresh).reason, /먼저/);
  assert.equal(findOffer('land:tank1', fresh).reason, '온실 1호 (비닐하우스) 재건 먼저');
  assert.equal(findOffer('cooler', fresh).reason, 'Lv.3 필요');
  assert.equal(findOffer('tiller', { ...fresh, level: 4 }).reason, '기계 조작 1단계 필요');

  const ready = { ...fresh, level: 8, machinery: 1, owned: { gh1: true, gh1b: true, north: true } };
  assert.equal(findOffer('land:north', ready).status, 'owned');
  assert.equal(findOffer('land:gh2', ready).status, 'buy');
  assert.equal(findOffer('land:tank2', ready).status, 'locked');
  assert.equal(findOffer('tiller', ready).status, 'buy');
  assert.equal(findOffer('tiller', { ...ready, tiller: true }).status, 'owned');

  const hauled = { ...ready, carrier: 'cart' };
  assert.equal(findOffer('carrier:cart', hauled), null);
  assert.equal(findOffer('carrier:basket', hauled), null);
  assert.equal(findOffer('carrier:ecart', hauled).status, 'buy');
  assert.equal(findOffer('carrier:ecart', { ...fresh, level: 6, carrier: 'cart' }).reason, 'Lv.7 필요');

  assert.equal(findOffer('cooler', { ...ready, coolers: COOLER_MAX }).status, 'max');
  assert.equal(findOffer('cooler', { ...ready, coolers: 2 }).status, 'buy');
  assert.equal(findOffer('cooler', { ...ready, coolers: 2 }).name, '저온 저장고 4호');

  assert.equal(findOffer('vinyl:north', fresh).reason, '땅을 먼저 사세요');
  assert.equal(findOffer('vinyl:base', fresh).status, 'buy');
  assert.equal(findOffer('vinyl:base', { ...fresh, vinyl: { base: true } }).status, 'owned');
  assert.equal(findOffer('vinyl:north', ready).status, 'buy');

  assert.equal(findOffer('fence:base:wood', { ...fresh, fences: { base: 'wood' } }).status, 'owned');
  assert.equal(findOffer('fence:base:electric', { ...fresh, fences: { base: 'wood' } }).status, 'buy');
  assert.equal(findOffer('fence:base:wood', { ...fresh, fences: { base: 'electric' } }).status, 'owned');

  assert.equal(findOffer('reinf:gh1', ready).status, 'buy');
  assert.equal(findOffer('reinf:gh1', { ...ready, ghReinforced: { gh1: true } }).status, 'owned');
  assert.equal(findOffer('reinf:gh2', ready), null);

  const smallFence = findOffer('fence:custom:wood', { ...fresh, customCount: 4, customPerimeter: 10 });
  assert.equal(smallFence, null);
  const fenced = findOffer('fence:custom:wood', { ...fresh, customCount: 4, customPerimeter: 20 });
  assert.equal(fenced.status, 'buy');
  assert.ok(fenced.cost >= 1000000);
  assert.equal(findOffer('fence:custom:wood', fresh), null);
});

test('an owned or locked facility is not a successful gem purchase', () => {
  const owned = evaluateOffer(findOffer('land:north', { ...freshGemContext(), level: 8, owned: { north: true } }), 999);
  assert.equal(owned.ok, false);
  assert.match(owned.reason, /보유/);
  const locked = evaluateOffer(findOffer('land:gh1'), 999);
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /Lv\.3/);
  const maxed = evaluateOffer(findOffer('cooler', { ...freshGemContext(), level: 8, coolers: 3 }), 999);
  assert.equal(maxed.ok, false);
  assert.match(maxed.reason, /최대/);
});
