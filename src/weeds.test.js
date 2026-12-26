import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEED_SEASON_CHANCE, WEED_GREENHOUSE_CHANCE, WEED_GREENHOUSE_WINTER_CHANCE,
  WEED_SPREAD_BONUS, WEED_SPREAD_BONUS_WINTER, WEED_SPREAD_DIST,
  weedSpawnChance, weedSpreadBonus, weedChance, applyWeedGrowth,
} from './weeds.js';

const bed = (x, z, extra = {}) => ({ x, z, sp: 'tulip', wilted: false, weeds: false, gh: false, ...extra });

test('spring summer and autumn outdoor weed chances stay the same', () => {
  assert.deepEqual(WEED_SEASON_CHANCE.slice(0, 3), [0.14, 0.22, 0.12]);
  assert.equal(weedSpawnChance(0, bed(0, 0)), 0.14);
  assert.equal(weedSpawnChance(1, bed(0, 0)), 0.22);
  assert.equal(weedSpawnChance(2, bed(0, 0)), 0.12);
  assert.equal(weedSpreadBonus(0), 0.25);
  assert.equal(weedSpreadBonus(1), 0.25);
  assert.equal(weedSpreadBonus(2), 0.25);
  assert.equal(WEED_SPREAD_BONUS, 0.25);
});

test('greenhouse weed chance stays 3% outside winter', () => {
  assert.equal(WEED_GREENHOUSE_CHANCE, 0.03);
  for (const sea of [0, 1, 2]) {
    assert.equal(weedSpawnChance(sea, bed(0, 0, { gh: true })), 0.03);
    assert.equal(weedChance(bed(0, 0, { gh: true }), sea, []), 0.03);
  }
});

test('winter weeds spawn and spread less than other seasons', () => {
  const winterOutdoor = weedSpawnChance(3, bed(0, 0));
  const winterGh = weedSpawnChance(3, bed(0, 0, { gh: true }));
  assert.equal(winterOutdoor, 0.01);
  assert.equal(winterGh, WEED_GREENHOUSE_WINTER_CHANCE);
  assert.ok(winterOutdoor < 0.03); // 예전 겨울 노지 3%보다 낮음
  assert.ok(winterGh < WEED_GREENHOUSE_CHANCE);
  assert.ok(winterOutdoor < weedSpawnChance(2, bed(0, 0)));
  assert.ok(winterOutdoor < weedSpawnChance(0, bed(0, 0)));
  assert.ok(winterOutdoor < weedSpawnChance(1, bed(0, 0)));
  assert.equal(weedSpreadBonus(3), WEED_SPREAD_BONUS_WINTER);
  assert.ok(WEED_SPREAD_BONUS_WINTER < WEED_SPREAD_BONUS);
});

test('vinyl-tunnel beds use the outdoor winter chance', () => {
  const vinylBed = bed(0, 0, { land: 'base', gh: false });
  assert.equal(weedSpawnChance(3, vinylBed), weedSpawnChance(3, bed(0, 0)));
  assert.equal(weedChance(vinylBed, 3, []), 0.01);
  assert.equal(weedChance(bed(0, 0, { gh: true }), 3, []), 0.01);
});

test('nearby weeds add the season spread bonus', () => {
  const target = bed(1.3, 0);
  const neighbor = bed(0, 0, { weeds: true });
  assert.ok(Math.hypot(neighbor.x - target.x, neighbor.z - target.z) < WEED_SPREAD_DIST);
  assert.equal(weedChance(target, 0, [neighbor]), 0.14 + 0.25);
  assert.equal(weedChance(target, 1, [neighbor]), 0.22 + 0.25);
  assert.equal(weedChance(target, 2, [neighbor]), 0.12 + 0.25);
  assert.equal(weedChance(target, 3, [neighbor]), 0.01 + 0.08);
  assert.equal(weedChance(bed(1.3, 0, { gh: true }), 3, [neighbor]), 0.01 + 0.08);
  assert.equal(weedChance(bed(1.3, 0, { gh: true }), 1, [neighbor]), 0.03 + 0.25);
  const far = bed(4, 0, { weeds: true });
  assert.equal(weedChance(target, 3, [far]), 0.01);
});

test('applyWeedGrowth skips empty wilted weedy and locked beds', () => {
  const plots = [
    bed(0, 0),
    bed(1.3, 0, { sp: null }),
    bed(2.6, 0, { wilted: true }),
    bed(3.9, 0, { weeds: true }),
    bed(5.2, 0, { locked: true }),
  ];
  const n = applyWeedGrowth(plots, 1, {
    random: () => 0,
    locked: (p) => !!p.locked,
  });
  assert.equal(n, 1);
  assert.equal(plots[0].weeds, true);
  assert.equal(plots[1].weeds, false);
  assert.equal(plots[2].weeds, false);
  assert.equal(plots[3].weeds, true);
  assert.equal(plots[4].weeds, false);
});

test('winter mornings grow fewer weeds than autumn on the same beds', () => {
  const makeField = () => {
    const plots = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) plots.push(bed(c * 1.3, r * 1.3));
    }
    plots[0].weeds = true; // 이미 난 잡초가 옆으로 번질 수 있게
    return plots;
  };
  const countNew = (season, rolls) => {
    let i = 0;
    const plots = makeField();
    applyWeedGrowth(plots, season, { random: () => rolls[i++] });
    return plots.filter((p) => p.weeds).length - 1;
  };
  // 같은 난수 열에서 겨울 문턱(발생 1% · 번짐 9%)이 가을·봄·여름보다 높다
  const rolls = Array.from({ length: 24 }, (_, i) => ((i * 17) % 100) / 100);
  const winterNew = countNew(3, rolls);
  assert.ok(winterNew < countNew(2, rolls));
  assert.ok(winterNew < countNew(0, rolls));
  assert.ok(winterNew < countNew(1, rolls));
});

test('a winter greenhouse morning uses the reduced winter rates', () => {
  const plots = [
    bed(0, 0, { gh: true, weeds: true }),
    bed(1.3, 0, { gh: true }),
    bed(4, 0, { gh: true }),
  ];
  // 0.15는 예전 온실 겨울 번짐(3%+25%=28%)에는 걸리지만, 지금은 9%라 안 걸림
  // 먼 칸 0.02는 예전 온실 3%에는 걸리지만 겨울 1%에는 안 걸림
  const rolls = [0.15, 0.02];
  let i = 0;
  const n = applyWeedGrowth(plots, 3, { random: () => rolls[i++] });
  assert.equal(n, 0);
  assert.equal(plots[1].weeds, false);
  assert.equal(plots[2].weeds, false);

  const summer = [
    bed(0, 0, { gh: true, weeds: true }),
    bed(1.3, 0, { gh: true }),
    bed(4, 0, { gh: true }),
  ];
  i = 0;
  const summerN = applyWeedGrowth(summer, 1, { random: () => rolls[i++] });
  assert.equal(summerN, 2);
  assert.equal(summer[1].weeds, true);
  assert.equal(summer[2].weeds, true);
});
