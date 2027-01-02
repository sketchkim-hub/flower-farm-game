import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETICS, DEFAULT_LOOK, CHAR_OUTFIT_ITEMS, emptyCharacter, migrateCharacter,
  equipItem, unequipSlot, buyCosmetic, grantPack, grantCosmetic, isOwned, lookOf, playUnlocked,
  cosmeticOffers, syncPlayUnlocks, cosmeticDesc,
} from './character.js';
import { findOffer, purchase, applyGrant, freshGemContext } from './gemShop.js';
import { IAP_PRODUCTS } from './iapProducts.js';
import { shopHtml } from './shopUI.js';

test('old saves without character data keep the default farmer look', () => {
  const migrated = migrateCharacter(undefined, { level: 1, harvested: 0, sold: 0 });
  assert.deepEqual(migrated.equipped, DEFAULT_LOOK);
  assert.deepEqual(migrated.owned, {});
  const broken = migrateCharacter({ equipped: { hat: 'nope', hair: 'hair_pink' }, owned: { hair_pink: true } });
  assert.equal(broken.equipped.hat, DEFAULT_LOOK.hat);
  assert.equal(broken.equipped.hair, 'hair_pink');
  const lockedPink = migrateCharacter({ equipped: { hair: 'hair_pink' } });
  assert.equal(lockedPink.equipped.hair, DEFAULT_LOOK.hair);
});

test('equip and unequip only work for owned clothes and stay cosmetic', () => {
  let ch = emptyCharacter();
  const locked = equipItem(ch, 'hat_beret', { level: 1 });
  assert.equal(locked.ok, false);
  const capEarly = equipItem(ch, 'hat_cap', { level: 2 });
  assert.equal(capEarly.ok, false);
  const cap = equipItem(ch, 'hat_cap', { level: 3 });
  assert.equal(cap.ok, true);
  assert.equal(cap.character.equipped.hat, 'hat_cap');
  const off = unequipSlot(cap.character, 'hat', { level: 3 });
  assert.equal(off.character.equipped.hat, 'hat_none');
  const resetTop = unequipSlot(off.character, 'top', { level: 3 });
  assert.equal(resetTop.character.equipped.top, DEFAULT_LOOK.top);
  assert.equal(lookOf(resetTop.character).accessory, DEFAULT_LOOK.accessory);
  for (const item of Object.values(COSMETICS)) {
    assert.equal(item.harvestBonus, undefined);
    assert.equal(item.gold, undefined);
    assert.equal(item.xp, undefined);
  }
});

test('play unlocks follow level, harvest, and sales, and gem clothes cost gems', () => {
  assert.equal(playUnlocked(COSMETICS.hat_cap, { level: 3 }), true);
  assert.equal(playUnlocked(COSMETICS.acc_basket, { harvested: 19 }), false);
  assert.equal(playUnlocked(COSMETICS.hat_wreath, { sold: 25 }), true);
  const synced = syncPlayUnlocks(emptyCharacter(), { level: 5, harvested: 40, sold: 25 });
  assert.equal(synced.owned.hat_cap, true);
  assert.equal(synced.owned.top_work, true);
  assert.equal(synced.owned.boot_yellow, true);
  assert.equal(isOwned('hat_beret', { level: 9 }), false);

  const poor = buyCosmetic(emptyCharacter(), 'hat_beret', 10);
  assert.equal(poor.ok, false);
  assert.equal(poor.short, true);
  const bought = buyCosmetic(emptyCharacter(), 'hat_beret', 40);
  assert.equal(bought.ok, true);
  assert.equal(bought.gems, 10);
  assert.equal(bought.spent, 30);
  assert.equal(bought.character.owned.hat_beret, true);
  assert.equal(bought.character.equipped.hat, 'hat_beret');
  assert.match(bought.message, /베레모를 입고 저장했어요/);
  assert.equal(cosmeticDesc('hat_straw', '하나'), '하나가 처음부터 쓰던 밀짚모자');
  assert.equal(cosmeticDesc('hat_straw', '하늘'), '하늘이 처음부터 쓰던 밀짚모자');
  const again = buyCosmetic(bought.character, 'hat_beret', 40);
  assert.equal(again.ok, false);

  const start = { ...freshGemContext(), gems: 40 };
  const offer = findOffer('cosmetic:top_hanbok', start);
  assert.equal(offer.gems, 40);
  assert.equal(offer.status, 'buy');
  const pay = purchase(start, 'cosmetic:top_hanbok', 'gems');
  assert.equal(pay.ok, true);
  const after = applyGrant(start, pay);
  assert.equal(after.gems, 0);
  assert.equal(after.characterOwned.top_hanbok, true);
  const shopBuy = purchase({ ...freshGemContext(), gems: 5 }, 'cosmetic:hair_black', 'gems');
  assert.equal(shopBuy.ok, false);
});

test('festival pack clothes stay locked until the optional Play product is owned', () => {
  const pack = IAP_PRODUCTS.find((p) => p.id === 'char_outfit_pack');
  assert.equal(pack.optional, true);
  assert.deepEqual(pack.grant.cosmetics, CHAR_OUTFIT_ITEMS);
  assert.equal(cosmeticOffers().find((o) => o.id === 'hat_festival').status, 'pack');
  const owned = grantPack(emptyCharacter());
  assert.equal(owned.owned.top_festival, true);
  const worn = equipItem(owned, 'top_festival');
  assert.equal(worn.ok, true);

  const iap = {
    native: true, status: 'ready', gems: 0,
    owns: () => false, price: () => null, canBuy: () => false,
    decorList: () => [], hasDecor: () => false, isActive: () => true,
  };
  const hidden = shopHtml(iap, freshGemContext(), 'pay');
  assert.equal(hidden.includes('축제 한복 세트'), false);
  const shown = shopHtml({ ...iap, canBuy: (id) => id === 'char_outfit_pack' }, freshGemContext(), 'pay');
  assert.match(shown, /축제 한복 세트/);
  const decor = shopHtml({ ...iap, native: false, status: 'web' }, freshGemContext(), 'decor');
  assert.match(decor, /주인 캐릭터 꾸미기/);
  assert.match(decor, /리본 밀짚모자/);
  assert.match(decor, /data-gemspend="cosmetic:hat_ribbon"/);
});

test('referral apron stays locked until a friend welcome grants it', () => {
  assert.equal(COSMETICS.top_friend.unlock, 'referral');
  assert.equal(isOwned('top_friend', { level: 9 }), false);
  assert.equal(cosmeticOffers().find((o) => o.id === 'top_friend').reason, '친구 초대로 받아요');
  const gifted = grantCosmetic(emptyCharacter(), 'top_friend');
  assert.equal(gifted.ok, true);
  assert.equal(gifted.character.owned.top_friend, true);
  const worn = equipItem(gifted.character, 'top_friend');
  assert.equal(worn.ok, true);
  assert.equal(COSMETICS.top_friend.gold, undefined);
});
