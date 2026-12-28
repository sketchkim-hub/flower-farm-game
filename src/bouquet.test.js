import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOWERS } from './data.js';
import { MARKET_REF } from './economy.js';
import { bouquetMix, bouquetFits, bouquetBatchPlan } from './bouquet.js';

const flowers = {
  lily: { kind: 'flower' },
  rose: { kind: 'flower' },
  tulip: { kind: 'flower' },
  lisianthus: { kind: 'flower' },
  gypsophila: { kind: 'filler' },
  eucalyptus: { kind: 'foliage' },
  olive: { kind: 'foliage' },
  violet: { kind: 'wild' },
};
const ref = {
  lily: 14000, rose: 11000, tulip: 7000, lisianthus: 12000,
  gypsophila: 9000, eucalyptus: 6000, olive: 8000, violet: 3000,
};

test('a bouquet needs three different flowers', () => {
  assert.equal(bouquetMix({ lily: 9, rose: 9 }, flowers, ref), null);
  assert.equal(bouquetBatchPlan({
    counts: { lily: 9 }, flowers, marketRef: ref, carried: 9, cap: 30,
  }).count, 0);
  assert.equal(bouquetBatchPlan({
    counts: {}, flowers, marketRef: ref, carried: 0, cap: 30,
  }).count, 0);
});

test('the mix takes the priciest foliage, filler, then flower', () => {
  const mix = bouquetMix({
    lily: 2, rose: 5, tulip: 5, lisianthus: 4, gypsophila: 3, eucalyptus: 2, olive: 2, violet: 4,
  }, flowers, ref);
  assert.deepEqual(mix.kinds, ['olive', 'gypsophila', 'lily']);
  assert.equal(mix.bonus, 0.3);
});

test('equal reference prices keep catalog order', () => {
  const tied = {
    a: { kind: 'foliage' }, b: { kind: 'foliage' }, c: { kind: 'filler' }, d: { kind: 'flower' },
  };
  const mix = bouquetMix({ a: 1, b: 1, c: 1, d: 1 }, tied, { a: 5, b: 5, c: 5, d: 5 });
  assert.deepEqual(mix.kinds, ['a', 'c', 'd']);
});

test('batch crafting spends the best mix first, then the next', () => {
  const counts = { lily: 2, rose: 5, tulip: 5, gypsophila: 3, eucalyptus: 2, violet: 4 };
  const plan = bouquetBatchPlan({ counts, flowers, marketRef: ref, carried: 21, cap: 30 });
  assert.equal(plan.count, 7);
  assert.deepEqual(plan.groups.map((g) => [g.kinds, g.n, g.bonus]), [
    [['eucalyptus', 'gypsophila', 'lily'], 2, 0.3],
    [['gypsophila', 'rose', 'tulip'], 1, 0.15],
    [['violet', 'rose', 'tulip'], 4, 0.15],
  ]);
  assert.equal(plan.load, 21 - 7 * 2);
  assert.deepEqual(counts, { lily: 2, rose: 5, tulip: 5, gypsophila: 3, eucalyptus: 2, violet: 4 });
});

test('three flowers and no filler still batch, with no mix bonus', () => {
  const plan = bouquetBatchPlan({
    counts: { lily: 4, rose: 2, tulip: 9 }, flowers, marketRef: ref, carried: 15, cap: 30,
  });
  assert.equal(plan.count, 2);
  assert.deepEqual(plan.groups, [{ kinds: ['lily', 'rose', 'tulip'], bonus: 0, n: 2 }]);
});

test('the real catalog uses the same greedy order', () => {
  const counts = { lily: 2, rose: 5, tulip: 5, gypsophila: 3, eucalyptus: 2, violet: 4 };
  const plan = bouquetBatchPlan({
    counts, flowers: FLOWERS, marketRef: MARKET_REF, carried: 21, cap: 400,
  });
  assert.deepEqual(plan.groups[0].kinds, ['eucalyptus', 'gypsophila', 'lily']);
  assert.equal(plan.count, 7);
});

test('a craft that stays inside the bag is allowed, and one that overflows is not', () => {
  assert.equal(bouquetFits(10, 20, 3, 1), true);
  assert.equal(bouquetFits(10, 12, 3, 6), false);
  assert.equal(bouquetFits(30, 10, 3, 1), true);
  assert.equal(bouquetFits(30, 10, 0, 1), false);
});

test('batching stops before the bag would get heavier than its cap', () => {
  const counts = { lily: 10, rose: 10, tulip: 10 };
  const plan = bouquetBatchPlan({
    counts, flowers, marketRef: ref, carried: 30, cap: 32, gain: 4,
  });
  assert.equal(plan.count, 2);
  assert.equal(plan.load, 32);
  const materials = bouquetBatchPlan({
    counts, flowers, marketRef: ref, carried: 0, cap: Infinity, gain: 4,
  }).count;
  assert.equal(materials, 10);
  assert.ok(plan.count < materials);
});

test('an overfilled bag can still craft when each bouquet lightens the load', () => {
  const plan = bouquetBatchPlan({
    counts: { lily: 3, rose: 3, tulip: 3 }, flowers, marketRef: ref, carried: 9, cap: 5,
  });
  assert.equal(plan.count, 3);
  assert.equal(plan.load, 3);
});

test('an overfilled bag refuses a craft that would add more weight', () => {
  const plan = bouquetBatchPlan({
    counts: { lily: 3, rose: 3, tulip: 3 }, flowers, marketRef: ref, carried: 9, cap: 5, gain: 10,
  });
  assert.equal(plan.count, 0);
  assert.equal(plan.load, 9);
});

test('crop icons stay on widely supported emoji and match the market board', async () => {
  const { MARKET_FLOWERS } = await import('../scripts/site-market.mjs');
  const banned = ['🪻', '🪴', '🩷', '🤍', '🟣', '🪵', '🪨', '🪦', '🛖', '🛻', '🩺', '🪓', '🧑‍🌾', '🟢', '🪷', '🫛', '🫚', '🪸'];
  assert.equal(FLOWERS.lisianthus.icon, '💐');
  assert.equal(FLOWERS.lily.icon, '💮');
  for (const f of Object.values(FLOWERS)) {
    assert.equal(banned.includes(f.icon), false, f.name);
  }
  for (const f of MARKET_FLOWERS) {
    assert.equal(f.icon, FLOWERS[f.key].icon, f.key);
    assert.equal(banned.includes(f.icon), false, f.name);
  }
});
