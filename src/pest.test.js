import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PEST_WAGE_BASE, PEST_WALK_SPEED, PEST_WORK_SECONDS, PEST_COST_PER_PLOT,
  pestWage, pestProtected, pestRole, pickPestTarget, applyWorkerSpray, migrateWorkers,
} from './pest.js';

const at = (x, z, extra = {}) => ({ x, z, sp: 'tulip', sick: 0, wilted: false, ...extra });

test('pest worker pay and pace match other field workers', () => {
  assert.equal(PEST_WAGE_BASE, 90000);
  assert.equal(PEST_WALK_SPEED, 3.2);
  assert.equal(PEST_WORK_SECONDS, 0.9);
  assert.equal(PEST_COST_PER_PLOT, 1);
  assert.equal(pestWage(1), 90000);     // 현실
  assert.equal(pestWage(0.7), 63000);   // 중급
  assert.equal(pestWage(0.35), 31000);  // 쉬움. 90000×0.35 가 부동소수로 31499.99… 라 천 원 단위는 31,000 (비료·영양제 일꾼과 같음)
});

test('cure comes before a nearer unprotected crop, and the sicker bed first', () => {
  const plots = [
    at(0, 0),                 // 바로 앞, 예방만 필요
    at(8, 0, { sick: 1 }),    // 먼 가벼운 병충해
    at(4, 0, { sick: 3 }),    // 중간, 곧 죽을 병충해
  ];
  const first = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 5, 4);
  assert.equal(first.role, 'cure');
  assert.equal(first.index, 2);
  plots[2].sick = 0;
  plots[2].sprayDay = 5;
  const second = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 5, 3);
  assert.equal(second.role, 'cure');
  assert.equal(second.index, 1);
  plots[1].sick = 0;
  plots[1].sprayDay = 5;
  const third = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 5, 2);
  assert.equal(third.role, 'prevent');
  assert.equal(third.index, 0);
});

test('one bottle treats one bed and leaves the neighbors sick', () => {
  const plots = [
    at(0, 0, { sick: 2 }),
    at(1.3, 0, { sick: 3 }),
    at(0, 1.3, { sick: 1 }),
  ];
  const pick = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 4, 3);
  assert.equal(pick.index, 1);
  const result = applyWorkerSpray(plots[1], 4, 3);
  assert.equal(result.ok, true);
  assert.equal(result.cost, 1);
  assert.equal(result.stock, 2);
  assert.equal(result.cured, true);
  assert.equal(plots[1].sick, 0);
  assert.equal(plots[1].sprayDay, 4);
  assert.equal(plots[0].sick, 2);
  assert.equal(plots[0].sprayDay, undefined);
  assert.equal(plots[2].sick, 1);
  const again = applyWorkerSpray(plots[0], 4, result.stock);
  assert.equal(again.cost, 1);
  assert.equal(again.stock, 1);
  assert.equal(plots[2].sick, 1);
});

test('the worker stops without spending a bottle when pesticide is gone', () => {
  const plots = [at(0, 0, { sick: 2 }), at(1.3, 0)];
  const pick = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 2, 0);
  assert.equal(pick.index, null);
  assert.equal(pick.stop, 'no-pesticide');
  const result = applyWorkerSpray(plots[0], 2, 0);
  assert.equal(result.ok, false);
  assert.equal(result.cost, 0);
  assert.equal(result.stock, 0);
  assert.equal(plots[0].sick, 2);
  assert.equal(plots[0].sprayDay, undefined);
});

test('no work means idle, not the out-of-pesticide stop', () => {
  const plots = [at(0, 0, { sprayDay: 1 })];
  assert.equal(pestProtected(plots[0], 1), true);
  assert.equal(pestProtected(plots[0], 3), true);
  assert.equal(pestProtected(plots[0], 4), false);
  const idle = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 2, 0);
  assert.equal(idle.stop, null);
  assert.equal(idle.index, null);
});

test('easy mode only treats disease that is already there', () => {
  const plots = [at(0, 0), at(3, 0, { sick: 1 })];
  const pick = pickPestTarget(plots, { x: 0, z: 0 }, new Set(), 1, 2, { risk: false });
  assert.equal(pick.index, 1);
  assert.equal(pick.role, 'cure');
  assert.equal(pestRole(plots[0], 1, { risk: false }), null);
});

test('locked, wilted, empty, and claimed beds are skipped', () => {
  const plots = [
    at(0, 0, { sick: 3 }),
    at(1, 0, { sick: 2, wilted: true }),
    at(2, 0, { sick: 2, sp: null }),
    at(3, 0, { sick: 1 }),
  ];
  const pick = pickPestTarget(plots, { x: 0, z: 0 }, new Set([0]), 1, 2, {
    locked: (p) => p.x === 3,
  });
  assert.equal(pick.index, null);
  assert.equal(pick.stop, null);
});

test('an old save stays compatible and a hired pest worker comes back', () => {
  const old = JSON.parse(JSON.stringify({ v: 3, S: { workers: { water: true, harvest: false }, gold: 10, pesticide: 2 } }));
  const migrated = migrateWorkers(old.S.workers);
  assert.equal(migrated.pest, false);
  assert.equal(migrated.water, true);
  assert.equal(migrated.harvest, false);
  assert.equal(old.S.workers.pest, undefined);
  assert.equal(old.S.pesticide, 2);

  const hired = { pest: true, tonic: true, water: false };
  const round = migrateWorkers(JSON.parse(JSON.stringify(hired)));
  assert.equal(round.pest, true);
  assert.equal(round.tonic, true);
  assert.equal(round.water, false);

  assert.equal(migrateWorkers(undefined).pest, false);
  assert.equal(migrateWorkers(null).pest, false);
});
