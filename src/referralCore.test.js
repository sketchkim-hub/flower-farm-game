import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateReferralCode, normalizeReferralCode, parseReferralCode, isReferralCode,
  webReferralUrl, playReferralUrl, farmSharePlayLinks, referralShareMessageKo,
  isBrandNewSave, isProgressedSave, canRedeemReferral, canEnterReferralCode,
  applyFriendWelcome, emptyReferralSave, canCreditFriend, canClaimReferrerReward,
  referralProgressSummary, captureReferralFromSearch, REFERRAL_MAX_FRIENDS,
  REFERRAL_FRIEND_GOLD, REFERRAL_REFERRER_GOLD, REFERRAL_REFERRER_GEMS, REFERRAL_COSMETIC_ID,
} from './referralCore.js';

test('generated codes use the unambiguous alphabet and stay six characters', () => {
  const codes = new Set();
  for (let i = 0; i < 40; i++) {
    const code = generateReferralCode(() => (i * 0.17 + 0.03) % 1);
    assert.equal(code.length, 6);
    assert.equal(isReferralCode(code), true);
    assert.equal(/[01IO]/.test(code), false);
    codes.add(code);
  }
  assert.equal(normalizeReferralCode('ab-12'), '');
  assert.equal(normalizeReferralCode('kkatg2'), 'KKATG2');
});

test('parses web links, play install referrers, and typed codes', () => {
  assert.equal(parseReferralCode('KKATG2'), 'KKATG2');
  assert.equal(parseReferralCode('https://flowerpathfarm.com/?ref=KKATG2'), 'KKATG2');
  assert.equal(parseReferralCode('https://flowerpathfarm.com/farm.html?id=abc&ref=kkatg2'), 'KKATG2');
  assert.equal(parseReferralCode('ref=KKATG2'), 'KKATG2');
  assert.equal(parseReferralCode('utm_source=invite&ref=KKATG2'), 'KKATG2');
  assert.equal(parseReferralCode('https://play.google.com/store/apps/details?id=com.sketchkimhub.kkotgilfarm&referrer=ref%3DKKATG2'), 'KKATG2');
  assert.equal(parseReferralCode('not a code'), '');
  assert.equal(captureReferralFromSearch('?ref=KKATG2&utm_source=share'), 'KKATG2');
});

test('builds web and play links and a natural korean share message', () => {
  assert.equal(webReferralUrl('KKATG2'), 'https://flowerpathfarm.com/?ref=KKATG2');
  assert.equal(
    playReferralUrl('KKATG2'),
    'https://play.google.com/store/apps/details?id=com.sketchkimhub.kkotgilfarm&referrer=ref%3DKKATG2',
  );
  const links = farmSharePlayLinks('KKATG2');
  assert.match(links.play, /ref=KKATG2/);
  assert.match(links.store, /referrer=ref%3DKKATG2/);
  const msg = referralShareMessageKo('KKATG2');
  assert.match(msg, /같이 꽃 키워 볼래요/);
  assert.match(msg, /100만 원/);
  assert.match(msg, /추천 코드: KKATG2/);
  assert.equal(/평점|리뷰|별점/.test(msg), false);
});

test('friend welcome is only for a brand new save and grants once', () => {
  assert.equal(isBrandNewSave({ day: 0, level: 1, stats: { harvested: 0, sold: 0 } }), true);
  assert.equal(isProgressedSave({ day: 1, level: 1, stats: { harvested: 0, sold: 0 } }), true);
  assert.equal(canRedeemReferral({ day: 0, level: 1, stats: {} }, emptyReferralSave()).ok, true);
  assert.equal(canRedeemReferral({ day: 2, level: 1, stats: {} }, emptyReferralSave()).reason, 'progressed');
  assert.equal(canRedeemReferral({ day: 0, level: 1, stats: {} }, { redeemed: true }).reason, 'already');
  assert.equal(canEnterReferralCode({ day: 3, level: 2 }, emptyReferralSave()).ok, true);
  assert.equal(canEnterReferralCode({ day: 4, level: 2 }, emptyReferralSave()).reason, 'late');

  const start = { gold: 3000000, day: 0, level: 1 };
  const first = applyFriendWelcome(start, emptyReferralSave());
  assert.equal(first.ok, true);
  assert.equal(first.state.gold, 3000000 + REFERRAL_FRIEND_GOLD);
  assert.equal(first.reward.cosmeticId, REFERRAL_COSMETIC_ID);
  const again = applyFriendWelcome(first.state, first.referral);
  assert.equal(again.ok, false);
});

test('referrer credit and claims respect self, duplicates, level 5, and the cap of 10', () => {
  const profile = { credited: [], claimed: [] };
  assert.equal(canCreditFriend(profile, 'friend1', 'me').ok, true);
  assert.equal(canCreditFriend(profile, 'me', 'me').reason, 'self');
  profile.credited = ['friend1'];
  assert.equal(canCreditFriend(profile, 'friend1', 'me').reason, 'dup');
  assert.equal(canClaimReferrerReward(profile, 'friend1', 4).reason, 'level');
  assert.equal(canClaimReferrerReward(profile, 'friend1', 5).ok, true);
  profile.claimed = ['friend1'];
  assert.equal(canClaimReferrerReward(profile, 'friend1', 8).reason, 'already');

  const full = { credited: Array.from({ length: REFERRAL_MAX_FRIENDS }, (_, i) => `f${i}`), claimed: [] };
  assert.equal(canCreditFriend(full, 'extra', 'me').reason, 'cap');
  const summary = referralProgressSummary(
    { credited: ['a', 'b', 'c'], claimed: ['a'] },
    { a: 5, b: 4, c: 7 },
  );
  assert.deepEqual(summary, { joined: 3, reached: 2, claimed: 1, max: 10 });
  assert.equal(REFERRAL_REFERRER_GOLD, 1000000);
  assert.equal(REFERRAL_REFERRER_GEMS, 10);
});
