import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DECORATIONS, IAP_PRODUCTS } from './iapProducts.js';
import { SHOP_TABS, shopHtml } from './shopUI.js';
import { FLOWERS, PLANTABLE } from './data.js';
import {
  SUPPLIES, gemsForFacilityCost, GEM_BONUS_RATE, CONSUMABLE_BASE_QTY, CONSUMABLE_GOLD_PER_GEM,
  FACILITY_GOLD_PER_GEM_LO, DECOR_CASH, DECOR_GEMS,
  supplyOffers, facilityOffers, seedOffers, findOffer, evaluateOffer, freshGemContext,
  purchase, applyGrant, marketTabs, rebalanceRows, COOLER_MAX,
} from './gemShop.js';

test('the market stand sells flowers, not seeds or supplies', () => {
  const ids = marketTabs({ wear: true, orders: 3, facAlerts: 2 }).map(([id]) => id);
  assert.deepEqual(ids, ['price', 'sell', 'workers', 'facility', 'bouquet', 'orders']);
  for (const banned of ['seeds', 'tools', 'supply']) assert.equal(ids.includes(banned), false);
  assert.match(marketTabs({ orders: 1 }).map(([, label]) => label).join(' '), /경매 시세/);
  assert.match(marketTabs({ orders: 1 }).map(([, label]) => label).join(' '), /꽃다발/);
  assert.match(marketTabs({ orders: 4 })[4][1], /주문 \(4\)/);
  const shopIds = SHOP_TABS.map(([id]) => id);
  assert.deepEqual(shopIds, ['seeds', 'supply', 'facility', 'decor', 'pay']);
  const src = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
  const start = src.indexOf('function openMarket');
  const end = src.indexOf('function applyCare');
  const body = src.slice(start, end);
  assert.doesNotMatch(body, /data-buy=/);
  assert.doesNotMatch(body, /data-tonic/);
  assert.doesNotMatch(body, /data-fert/);
  assert.doesNotMatch(body, /data-pest/);
  assert.doesNotMatch(body, /data-carrier=/);
  assert.doesNotMatch(body, /씨앗 상점/);
  assert.match(body, /경매 시세/);
  assert.match(body, /꽃다발/);
  assert.match(body, /openShop\('seeds'\)/);
});

test('seeds and supplies are in the shop with cash and gem buttons', () => {
  const iap = {
    native: false, status: 'web', gems: 3, owns: () => false, price: () => null, canBuy: () => false,
    decorList: () => [], hasDecor: () => false, isActive: () => true,
  };
  const ctx = { ...freshGemContext(), gold: 100000, season: 0 };
  const seeds = shopHtml(iap, ctx, 'seeds');
  assert.match(seeds, /data-tab="seeds"/);
  assert.match(seeds, /data-cash="seed:tulip"/);
  assert.match(seeds, /data-gemspend="seed:tulip"/);
  assert.match(seeds, /보너스 \+2/);
  assert.doesNotMatch(seeds, /data-buy=/);
  const supplies = shopHtml(iap, ctx, 'supply');
  assert.match(supplies, /data-gemspend="supply:fert"/);
  assert.match(supplies, /data-cash="supply:fert"/);
  assert.match(supplies, /비료/);
  const facilities = shopHtml(iap, { ...ctx, level: 8 }, 'facility');
  assert.match(facilities, /큰 꽃바구니|손수레|꽃 카트/);
  assert.match(facilities, /온실 2호/);
  assert.match(facilities, /data-cash="carrier:basket"/);
  assert.match(facilities, /data-gemspend="carrier:basket"/);
});

test('gem seed and supply packs add a 40 percent quantity bonus', () => {
  const bonus = SUPPLIES.map((s) => [s.id, s.cashQty, s.gemQty, s.bonus, s.gems]);
  assert.deepEqual(bonus, [
    ['fert', 5, 7, 2, 6],
    ['tonic', 5, 7, 2, 9],
    ['spray', 5, 7, 2, 11],
  ]);
  for (const s of supplyOffers()) assert.equal(s.status, 'buy');
  for (const o of [...seedOffers(), ...supplyOffers()]) {
    assert.equal(o.gemBase, CONSUMABLE_BASE_QTY);
    assert.equal(o.bonus / o.gemBase, GEM_BONUS_RATE);
    assert.ok(o.gemQty > o.cashQty || o.cashPacks);
    const baseCash = o.kind === 'seed' ? o.unit * CONSUMABLE_BASE_QTY : o.cost;
    assert.equal(o.gems, Math.max(1, Math.round(baseCash / CONSUMABLE_GOLD_PER_GEM)));
  }
  assert.equal(findOffer('seed:tulip').unit, FLOWERS.tulip.seed);
  assert.equal(seedOffers().length, PLANTABLE.length);
});

test('decorations stay 40 gems, and real-money packs are not gem catalog items', () => {
  for (const d of Object.values(DECORATIONS)) {
    if (d.gems) assert.equal(d.gems, DECOR_GEMS);
  }
  assert.equal(findOffer('gems_small'), null);
  assert.equal(findOffer('starter_pack'), null);
  for (const p of IAP_PRODUCTS) assert.equal(findOffer(p.id), null);
  const decor = findOffer('decor:deco_flower_arch');
  assert.equal(decor.gems, 40);
  assert.equal(decor.cost, DECOR_CASH);
  assert.equal(findOffer('decor:deco_starter_lantern').status, 'pack');
});

test('buying with cash, gems, and bonus quantities, and rejecting a short wallet', () => {
  const start = { ...freshGemContext(), gold: 200000, gems: 40, seeds: { rose: 1 }, fert: 0, tonic: 0, pesticide: 0 };
  const snapshot = JSON.parse(JSON.stringify(start));
  const cash = purchase(start, 'seed:rose', 'cash', 1);
  assert.equal(cash.ok, true);
  assert.equal(cash.qty, 1);
  assert.equal(cash.bonus, 0);
  const afterCash = applyGrant(start, cash);
  assert.equal(afterCash.seeds.rose, 2);
  assert.equal(afterCash.gold, 200000 - FLOWERS.rose.seed);
  assert.deepEqual(start, snapshot);

  const saved = JSON.parse(JSON.stringify(afterCash));
  const gem = purchase(saved, 'seed:rose', 'gems');
  assert.equal(gem.ok, true);
  assert.equal(gem.qty, 7);
  assert.equal(gem.bonus, 2);
  const afterGem = applyGrant(saved, gem);
  assert.equal(afterGem.seeds.rose, 2 + 7);
  assert.equal(afterGem.gems, saved.gems - gem.gems);
  assert.equal(saved.seeds.rose, 2);

  const pack = purchase(saved, 'supply:fert', 'cash');
  const withFert = applyGrant(saved, pack);
  assert.equal(withFert.fert, 5);
  assert.equal(withFert.gold, saved.gold - 25000);
  const fertGem = purchase(withFert, 'supply:fert', 'gems');
  assert.equal(applyGrant(withFert, fertGem).fert, 5 + 7);

  const poor = { ...freshGemContext(), gold: 100, gems: 1, fert: 4 };
  const noCash = purchase(poor, 'supply:tonic', 'cash');
  const noGems = purchase(poor, 'supply:spray', 'gems');
  assert.equal(noCash.ok, false);
  assert.equal(noCash.short, true);
  assert.match(noCash.reason, /돈이 모자라요/);
  assert.equal(noGems.ok, false);
  assert.equal(noGems.short, true);
  assert.match(noGems.reason, /1개가 더 필요해요|개가 더 필요해요/);
  const unchanged = applyGrant(poor, noCash);
  assert.equal(unchanged.gold, 100);
  assert.equal(unchanged.tonic, 0);
  assert.equal(applyGrant(poor, noGems).gems, 1);
  assert.equal(applyGrant(poor, noGems).pesticide, 0);
});

test('a gem purchase is worth more than the cash pack it replaces', () => {
  for (const row of rebalanceRows()) {
    assert.ok(row.cash > 0, row.item);
    assert.ok(row.gems > 0, row.item);
    if (row.category === '씨앗' || row.category === '농자재') {
      assert.ok(row.bonus / CONSUMABLE_BASE_QTY >= 0.3 && row.bonus / CONSUMABLE_BASE_QTY <= 0.5, row.item);
      assert.equal(row.gemQty, row.cashQty + row.bonus);
      assert.ok(row.goldPerGem >= CONSUMABLE_GOLD_PER_GEM * 1.3, `${row.item} ${row.goldPerGem}`);
    }
    if (row.category === '시설') {
      assert.ok(row.goldPerGem >= FACILITY_GOLD_PER_GEM_LO, `${row.item} ${row.goldPerGem}`);
    }
    if (row.category === '꾸미기') {
      assert.equal(row.gems, DECOR_GEMS);
      assert.ok(row.cash / row.gems > CONSUMABLE_GOLD_PER_GEM);
    }
  }
  const facilities = rebalanceRows().filter((r) => r.category === '시설');
  const cheapest = facilities.reduce((a, b) => (a.cash < b.cash ? a : b));
  const dearest = facilities.reduce((a, b) => (a.cash > b.cash ? a : b));
  assert.ok(dearest.goldPerGem > cheapest.goldPerGem);
  assert.equal(gemsForFacilityCost(30000), 3);
  assert.equal(gemsForFacilityCost(50000000), 625);
});

test('every facility cash price has a gem price, including tools under 1,000,000 won', () => {
  const rich = {
    ...freshGemContext(), level: 8, machinery: 3,
    owned: { gh1: true, gh1b: true, gh2: true, north: true, south: true, east: true },
    customCount: 10, customPerimeter: 10,
  };
  const specs = facilityOffers(rich).map((o) => o.spec);
  for (const cheap of ['carrier:basket', 'carrier:barrow', 'carrier:cart']) {
    assert.equal(specs.includes(cheap), true, cheap);
    assert.equal(findOffer(cheap, rich).status, 'buy');
  }
  assert.ok(specs.includes('carrier:ecart'));
  assert.ok(specs.includes('tiller'));
  assert.ok(specs.includes('land:gh1'));
  assert.ok(specs.includes('vinyl:east'));
  assert.ok(specs.includes('fence:east:wood'));
  assert.equal(findOffer('vinyl:custom', rich).status, 'buy');
  assert.equal(findOffer('fence:custom:wood', rich).status, 'buy');
  for (const o of facilityOffers(rich)) {
    assert.ok(o.cost > 0, o.spec);
    assert.ok(o.gems >= 1, o.spec);
    assert.ok(o.cost / o.gems >= FACILITY_GOLD_PER_GEM_LO, `${o.spec} ${o.cost / o.gems}`);
  }
  assert.equal(findOffer('land:gh2', { ...freshGemContext(), level: 8, owned: { gh1b: true } }).gems, gemsForFacilityCost(50000000));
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
});

test('an owned or locked facility is not a successful purchase in either currency', () => {
  const ownedOffer = findOffer('land:north', { ...freshGemContext(), level: 8, gold: 9e9, gems: 999, owned: { north: true } });
  const owned = evaluateOffer(ownedOffer, { gold: 9e9, gems: 999 }, 'gems');
  assert.equal(owned.ok, false);
  assert.match(owned.reason, /보유/);
  const locked = evaluateOffer(findOffer('land:gh1', { ...freshGemContext(), gold: 9e9, gems: 999 }), { gold: 9e9, gems: 999 }, 'cash');
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /Lv\.3/);
  const maxed = evaluateOffer(findOffer('cooler', { ...freshGemContext(), level: 8, coolers: 3, gold: 9e9, gems: 999 }), { gold: 9e9, gems: 999 }, 'cash');
  assert.equal(maxed.ok, false);
  assert.match(maxed.reason, /최대/);
  const state = { ...freshGemContext(), level: 8, gold: 9e9, gems: 999, owned: { north: true } };
  const tried = purchase(state, 'land:north', 'cash');
  assert.equal(tried.ok, false);
  assert.equal(applyGrant(state, tried).gold, 9e9);
  assert.equal(applyGrant(state, tried).owned.north, true);
});

test('a cooler quote does not spend money until the plot is chosen', () => {
  const ready = { ...freshGemContext(), level: 8, gold: 50000000, gems: 400, coolers: 0 };
  const cash = purchase(ready, 'cooler', 'cash');
  const gems = purchase(ready, 'cooler', 'gems');
  assert.equal(cash.pending, 'place');
  assert.equal(gems.pending, 'place');
  assert.equal(applyGrant(ready, cash).gold, ready.gold);
  assert.equal(applyGrant(ready, gems).gems, ready.gems);
});

test('gem supply shortfall still names how many gems are missing', () => {
  const spray = findOffer('supply:spray');
  assert.equal(evaluateOffer(spray, spray.gems, 'gems').ok, true);
  const poor = evaluateOffer(spray, spray.gems - 1, 'gems');
  assert.equal(poor.ok, false);
  assert.equal(poor.short, true);
  assert.match(poor.reason, /1개가 더 필요해요/);
});
