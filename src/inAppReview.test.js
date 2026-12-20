import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REVIEW_STORAGE_KEY,
  REVIEW_COOLDOWN_MS,
  REVIEW_MAX_ATTEMPTS,
  REVIEW_MIN_LEVEL,
  REVIEW_MIN_SALES,
  emptyReviewState,
  loadReviewState,
  isReviewMilestone,
  reviewDenialReason,
  maybeRequestReview,
} from './inAppReview.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-18T03:00:00Z');

function mem(initial) {
  const box = new Map(initial ? [[REVIEW_STORAGE_KEY, initial]] : []);
  return {
    getItem: (k) => (box.has(k) ? box.get(k) : null),
    setItem: (k, v) => box.set(k, String(v)),
    dump: () => box.get(REVIEW_STORAGE_KEY) ?? null,
  };
}

function android(extra = {}) {
  return {
    storage: mem(),
    now: NOW,
    platform: 'android',
    uiBlocked: false,
    requestNative: async () => {},
    ...extra,
  };
}

test('constants match the Play review throttle', () => {
  assert.equal(REVIEW_STORAGE_KEY, 'kkotgil_review_prompt_v1');
  assert.equal(REVIEW_COOLDOWN_MS, 60 * DAY);
  assert.equal(REVIEW_MAX_ATTEMPTS, 3);
  assert.equal(REVIEW_MIN_LEVEL, 2);
  assert.equal(REVIEW_MIN_SALES, 2);
  assert.deepEqual(emptyReviewState(), { attempts: 0, lastAt: 0 });
});

test('a bouquet sale is eligible only from level 2', () => {
  assert.equal(isReviewMilestone({ level: 1, bouquetSale: true, sales: 0 }), false);
  assert.equal(isReviewMilestone({ level: 2, bouquetSale: true, sales: 0 }), true);
  assert.equal(isReviewMilestone({ level: 6, bouquetSale: true, sales: 0 }), true);
});

test('a market delivery is eligible only from level 2', () => {
  assert.equal(isReviewMilestone({ level: 1, marketDelivery: true }), false);
  assert.equal(isReviewMilestone({ level: 2, marketDelivery: true, sales: 0 }), true);
});

test('stem sales need two bundles, and a single sale is not enough', () => {
  assert.equal(isReviewMilestone({ level: 2, sales: 1 }), false);
  assert.equal(isReviewMilestone({ level: 2, sales: 2 }), true);
  assert.equal(isReviewMilestone({ level: 5, sales: 9 }), true);
  assert.equal(isReviewMilestone({ level: 1, sales: 10 }), false);
});

test('a level-up counts once the new level is 2 or higher', () => {
  assert.equal(isReviewMilestone({ level: 1, leveledUp: true, sales: 0 }), false);
  assert.equal(isReviewMilestone({ level: 2, leveledUp: true, sales: 0 }), true);
  assert.equal(isReviewMilestone({ level: 4, leveledUp: true }), true);
});

test('missing or junk milestones are not eligible', () => {
  assert.equal(isReviewMilestone(null), false);
  assert.equal(isReviewMilestone(undefined), false);
  assert.equal(isReviewMilestone({}), false);
  assert.equal(isReviewMilestone({ level: 'nope', bouquetSale: true }), false);
  assert.equal(isReviewMilestone({ level: 2, bouquetSale: 'yes' }), false);
  assert.equal(isReviewMilestone({ level: 2, sales: NaN }), false);
});

test('the first eligible android milestone requests a review and records one attempt', async () => {
  const storage = mem();
  let calls = 0;
  const result = await maybeRequestReview(android({
    storage,
    milestone: { level: 2, bouquetSale: true, sales: 0 },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 1);
  assert.deepEqual(result, {
    requested: true,
    reason: 'requested',
    state: { attempts: 1, lastAt: NOW },
  });
  assert.deepEqual(JSON.parse(storage.dump()), { attempts: 1, lastAt: NOW });
});

test('a market delivery and a two-bundle sale and a level-up each qualify', async () => {
  for (const milestone of [
    { level: 2, marketDelivery: true },
    { level: 3, sales: 2 },
    { level: 2, leveledUp: true, sales: 0 },
  ]) {
    let calls = 0;
    const result = await maybeRequestReview(android({
      milestone,
      requestNative: async () => { calls += 1; },
    }));
    assert.equal(calls, 1, JSON.stringify(milestone));
    assert.equal(result.requested, true);
  }
});

test('level 1 and a single stem sale never call the native API', async () => {
  for (const milestone of [
    { level: 1, bouquetSale: true, marketDelivery: true, leveledUp: true, sales: 5 },
    { level: 2, sales: 1 },
    { level: 8 },
  ]) {
    let calls = 0;
    const storage = mem();
    const result = await maybeRequestReview(android({
      storage,
      milestone,
      requestNative: async () => { calls += 1; },
    }));
    assert.equal(calls, 0, JSON.stringify(milestone));
    assert.equal(result.requested, false);
    assert.equal(result.reason, 'milestone');
    assert.equal(storage.dump(), null);
  }
});

test('an open modal or tutorial blocks the request and does not spend an attempt', async () => {
  const storage = mem();
  let calls = 0;
  const result = await maybeRequestReview(android({
    storage,
    uiBlocked: true,
    milestone: { level: 4, bouquetSale: true },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 0);
  assert.deepEqual(result, { requested: false, reason: 'busy' });
  assert.equal(storage.dump(), null);
});

test('a second request inside 60 days is refused', async () => {
  const storage = mem(JSON.stringify({ attempts: 1, lastAt: NOW }));
  let calls = 0;
  const tooSoon = await maybeRequestReview(android({
    storage,
    now: NOW + REVIEW_COOLDOWN_MS - 1,
    milestone: { level: 3, marketDelivery: true },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 0);
  assert.equal(tooSoon.reason, 'cooldown');
  assert.equal(reviewDenialReason({ attempts: 1, lastAt: NOW }, NOW + REVIEW_COOLDOWN_MS - 1), 'cooldown');
  assert.deepEqual(JSON.parse(storage.dump()), { attempts: 1, lastAt: NOW });
});

test('a request is allowed again on the 60th day', async () => {
  const storage = mem(JSON.stringify({ attempts: 1, lastAt: NOW }));
  let calls = 0;
  const result = await maybeRequestReview(android({
    storage,
    now: NOW + REVIEW_COOLDOWN_MS,
    milestone: { level: 2, sales: 2 },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 1);
  assert.equal(result.requested, true);
  assert.equal(result.state.attempts, 2);
  assert.equal(result.state.lastAt, NOW + REVIEW_COOLDOWN_MS);
  assert.equal(reviewDenialReason({ attempts: 1, lastAt: NOW }, NOW + REVIEW_COOLDOWN_MS), null);
});

test('three attempts are the lifetime cap, even years later', async () => {
  const storage = mem();
  let calls = 0;
  const native = async () => { calls += 1; };
  for (let i = 0; i < 3; i++) {
    const result = await maybeRequestReview(android({
      storage,
      now: NOW + i * REVIEW_COOLDOWN_MS,
      milestone: { level: 2, bouquetSale: true },
      requestNative: native,
    }));
    assert.equal(result.requested, true);
    assert.equal(result.state.attempts, i + 1);
  }
  assert.equal(calls, 3);
  const blocked = await maybeRequestReview(android({
    storage,
    now: NOW + 3 * REVIEW_COOLDOWN_MS + 365 * DAY,
    milestone: { level: 9, leveledUp: true, bouquetSale: true, marketDelivery: true, sales: 40 },
    requestNative: native,
  }));
  assert.equal(calls, 3);
  assert.equal(blocked.reason, 'cap');
  assert.equal(blocked.requested, false);
  assert.equal(reviewDenialReason({ attempts: 3, lastAt: 0 }, NOW + 999 * DAY), 'cap');
  assert.deepEqual(JSON.parse(storage.dump()), { attempts: 3, lastAt: NOW + 2 * REVIEW_COOLDOWN_MS });
});

test('the cap is checked before the cooldown', () => {
  assert.equal(reviewDenialReason({ attempts: 3, lastAt: NOW }, NOW + REVIEW_COOLDOWN_MS), 'cap');
  assert.equal(reviewDenialReason({ attempts: 2, lastAt: 0 }, NOW), null);
  assert.equal(reviewDenialReason(null, NOW), null);
});

test('web and other platforms are a silent no-op and do not record an attempt', async () => {
  for (const platform of ['web', 'ios', 'electron', '']) {
    const storage = mem();
    let calls = 0;
    const result = await maybeRequestReview({
      storage,
      now: NOW,
      platform,
      milestone: { level: 5, bouquetSale: true, sales: 4 },
      requestNative: async () => { calls += 1; },
    });
    assert.equal(calls, 0, platform);
    assert.deepEqual(result, { requested: false, reason: 'unsupported' });
    assert.equal(storage.dump(), null);
  }
});

test('calling with no arguments on the web does not throw', async () => {
  const result = await maybeRequestReview();
  assert.equal(result.requested, false);
  assert.equal(result.reason, 'unsupported');
});

test('a native failure is ignored and still counts as an attempt', async () => {
  const storage = mem();
  const result = await maybeRequestReview(android({
    storage,
    milestone: { level: 2, marketDelivery: true },
    requestNative: async () => { throw new Error('Play declined the sheet'); },
  }));
  assert.deepEqual(result, { requested: false, reason: 'error' });
  assert.deepEqual(JSON.parse(storage.dump()), { attempts: 1, lastAt: NOW });
  let calls = 0;
  const again = await maybeRequestReview(android({
    storage,
    now: NOW + DAY,
    milestone: { level: 2, marketDelivery: true },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 0);
  assert.equal(again.reason, 'cooldown');
});

test('a synchronous native throw does not escape', async () => {
  const result = await maybeRequestReview(android({
    milestone: { level: 2, leveledUp: true },
    requestNative: () => { throw new Error('bridge missing'); },
  }));
  assert.equal(result.reason, 'error');
  assert.equal(result.requested, false);
});

test('a broken save is treated as a first attempt, and a failed write does not call native', async () => {
  const messy = mem('{');
  const recovered = await maybeRequestReview(android({
    storage: messy,
    milestone: { level: 2, bouquetSale: true },
  }));
  assert.equal(recovered.requested, true);
  assert.equal(JSON.parse(messy.dump()).attempts, 1);

  const angry = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
  };
  assert.deepEqual(loadReviewState(angry), { attempts: 0, lastAt: 0 });
  let calls = 0;
  const blocked = await maybeRequestReview(android({
    storage: angry,
    milestone: { level: 2, bouquetSale: true },
    requestNative: async () => { calls += 1; },
  }));
  assert.equal(calls, 0);
  assert.equal(blocked.reason, 'error');
});

test('the review module and the android plugin stay inside Play policy', () => {
  const js = readFileSync(new URL('./inAppReview.js', import.meta.url), 'utf8');
  const java = readFileSync(new URL('../android/app/src/main/java/com/sketchkimhub/kkotgilfarm/InAppReviewPlugin.java', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
  assert.equal(/마음에 드시|별점|5점을|call\.reject|Toast|AlertDialog/.test(js + java), false);
  assert.match(java, /ReviewManagerFactory\.create/);
  assert.match(java, /requestReviewFlow/);
  assert.match(java, /launchReviewFlow/);
  assert.match(gradle, /versionCode 12/);
  assert.match(gradle, /versionName "1\.0\.11"/);
  assert.match(gradle, /com\.google\.android\.play:review:2\.0\.2/);
});
