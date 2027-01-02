import test from 'node:test';
import assert from 'node:assert/strict';
import { IAP_PRODUCTS, DECORATIONS, seasonActive } from './iapProducts.js';
import { shopHtml } from './shopUI.js';
import { freshGemContext } from './gemShop.js';

const CATALOG = [
  ['starter_pack', 'nonconsumable', 1200, 0],
  ['deco_fence_pack', 'nonconsumable', 1900, 0],
  ['deco_pot_pack', 'nonconsumable', 1500, 0],
  ['season_winter_2026', 'nonconsumable', 2500, 0],
  ['gems_small', 'consumable', 1200, 50],
  ['gems_medium', 'consumable', 3300, 150],
  ['gems_large', 'consumable', 6600, 330],
];

test('seven Play products keep the release prices and gem amounts', () => {
  assert.deepEqual(
    IAP_PRODUCTS.filter((p) => CATALOG.some(([id]) => id === p.id)).map((p) => [p.id, p.type, p.krw, p.grant.gems || 0]),
    CATALOG,
  );
});

test('optional character outfit pack does not change existing product ids or won prices', () => {
  const pack = IAP_PRODUCTS.find((p) => p.id === 'char_outfit_pack');
  assert.ok(pack);
  assert.equal(pack.type, 'nonconsumable');
  assert.equal(pack.krw, 1900);
  assert.equal(pack.optional, true);
  assert.deepEqual(pack.grant.cosmetics, ['hat_festival', 'top_festival', 'acc_festival']);
  assert.equal(pack.grant.gold, undefined);
  assert.equal(pack.grant.gems, undefined);
});

test('purchases never grant gold or growth, and gems buy decorations at 40 each', () => {
  for (const p of IAP_PRODUCTS) {
    assert.equal(p.grant.gold, undefined);
    assert.equal(p.grant.xp, undefined);
  }
  const forSale = Object.values(DECORATIONS).filter((d) => d.gems > 0);
  assert.deepEqual(forSale.map((d) => d.gems), [40, 40, 40]);
});

test('winter 2026 set is sold from December 1 through February 28, Korea time', () => {
  const inside = [
    '2026-12-01T00:00:00+09:00',
    '2026-12-18T12:00:00+09:00',
    '2027-02-28T23:59:59+09:00',
  ];
  const outside = ['2026-11-30T23:59:59+09:00', '2027-03-01T00:00:00+09:00'];
  for (const t of inside) assert.equal(seasonActive('season_winter_2026', Date.parse(t)), true);
  for (const t of outside) assert.equal(seasonActive('season_winter_2026', Date.parse(t)), false);
});

test('the web shop lists the catalog and refuses checkout', () => {
  const iap = {
    native: false,
    status: 'web',
    gems: 10,
    owns: () => false,
    price: () => null,
    canBuy: () => false,
    decorList: () => [],
    hasDecor: () => false,
    isActive: () => true,
  };
  const html = shopHtml(iap, freshGemContext(), 'pay');
  assert.match(html, /앱에서만 구매 가능/);
  assert.doesNotMatch(html, /data-buy=/);
  assert.doesNotMatch(html, /구매 복원/);
  for (const [id] of CATALOG) {
    const p = IAP_PRODUCTS.find((x) => x.id === id);
    const visible = !p.seasonal || seasonActive(p.id);
    if (visible) assert.ok(html.includes(p.title), p.title);
    else assert.equal(html.includes(p.title), false, p.title);
  }
  assert.match(html, /data-tab="seeds"/);
  assert.match(html, /data-tab="supply"/);
  assert.match(html, /data-tab="facility"/);
  assert.match(html, /게임 머니로도 살 수 있어요/);
  const decor = shopHtml(iap, freshGemContext(), 'decor');
  assert.match(decor, /💎 40/);
  const supplies = shopHtml(iap, freshGemContext(), 'supply');
  assert.match(supplies, /비료/);
  assert.match(supplies, /data-gemspend="supply:fert"/);
  assert.match(supplies, /보너스 \+2/);
  const facilities = shopHtml(iap, freshGemContext(), 'facility');
  assert.match(facilities, /큰 꽃바구니|손수레|꽃 카트/);
  assert.match(facilities, /온실 2호/);
});

test('the native shop falls back to the suggested won price', () => {
  const html = shopHtml({
    native: true,
    status: 'ready',
    gems: 80,
    owns: () => false,
    price: () => null,
    canBuy: () => true,
    decorList: () => [],
    hasDecor: () => false,
    isActive: () => true,
  }, freshGemContext(), 'pay');
  assert.match(html, /구매 복원/);
  for (const [id, , krw] of CATALOG) {
    const p = IAP_PRODUCTS.find((x) => x.id === id);
    if (p.seasonal && !seasonActive(p.id)) continue;
    assert.match(html, new RegExp(`data-buy="${id}"`));
    assert.match(html, new RegExp(`₩${krw.toLocaleString('ko-KR')}`));
  }
});
