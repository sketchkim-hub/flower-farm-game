import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOWERS, PLANTABLE } from './data.js';
import { DECORATIONS } from './iapProducts.js';
import {
  SEED_PACK, seedPackGems, SUPPLIES, gemsForFacilityCost,
  seedOffers, supplyOffers, facilityOffers, findOffer, evaluateOffer, freshGemContext,
  COOLER_MAX,
} from './gemShop.js';

test('seed packs cost 5 to 10 gems by tier and always contain 5 seeds', () => {
  assert.equal(SEED_PACK, 5);
  const prices = Object.fromEntries(seedOffers().map((o) => [o.id, o.gems]));
  assert.equal(prices.gerbera, 5);
  assert.equal(prices.sunflower, 5);
  assert.equal(prices.chrysanthemum, 5);
  assert.equal(prices.tulip, 7);
  assert.equal(prices.carnation, 7);
  assert.equal(prices.gypsophila, 7);
  assert.equal(prices.lisianthus, 7);
  assert.equal(prices.rose, 9);
  assert.equal(prices.lily, 9);
  assert.equal(prices.eucalyptus, 10);
  for (const id of PLANTABLE) {
    const gems = seedPackGems(FLOWERS[id].seed);
    assert.ok(gems >= 5 && gems <= 10, id);
    assert.equal(findOffer(`seed:${id}`).qty, 5);
    assert.equal(findOffer(`seed:${id}`).gems, gems);
  }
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
  const offers = [...seedOffers(), ...supplyOffers(), ...facilityOffers()];
  for (const o of offers) assert.equal(o.gold, undefined);
});

test('a seed or supply purchase is refused when gems are short', () => {
  const tulip = findOffer('seed:tulip');
  assert.equal(evaluateOffer(tulip, 7).ok, true);
  const poor = evaluateOffer(tulip, 6);
  assert.equal(poor.ok, false);
  assert.equal(poor.short, true);
  assert.match(poor.reason, /1개가 더 필요해요/);
  const spray = findOffer('supply:spray');
  assert.equal(evaluateOffer(spray, 15).ok, true);
  assert.equal(evaluateOffer(spray, 14).short, true);
  assert.equal(evaluateOffer(findOffer('supply:fert'), 10).ok, true);
  assert.equal(evaluateOffer(findOffer('supply:tonic'), 11).short, true);
});

test('facilities stay inside 20 to 60 gems and scale with cash cost', () => {
  assert.equal(gemsForFacilityCost(30000), 20);
  assert.equal(gemsForFacilityCost(50000000), 60);
  assert.equal(findOffer('carrier:basket', { ...freshGemContext(), level: 2 }).gems, 20);
  assert.equal(findOffer('land:gh2', { ...freshGemContext(), level: 8, owned: { gh1b: true } }).gems, 60);
  const rich = { ...freshGemContext(), level: 8, machinery: 3, owned: { gh1: true, gh1b: true, gh2: true, north: true, south: true, east: true } };
  for (const o of facilityOffers(rich)) {
    assert.ok(o.gems >= 20 && o.gems <= 60, `${o.spec} ${o.gems}`);
  }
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
  assert.equal(findOffer('carrier:cart', hauled).status, 'owned');
  assert.equal(findOffer('carrier:basket', hauled).status, 'owned');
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

  const fenced = findOffer('fence:custom:wood', { ...fresh, customCount: 4, customPerimeter: 20 });
  assert.equal(fenced.status, 'buy');
  assert.ok(fenced.gems >= 20 && fenced.gems <= 60);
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
