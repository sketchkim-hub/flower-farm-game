import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HARVEST_WORKER_IDS, WORKER_IDS, WORKER_LEVEL_MAX, WORKER_NAMES,
  isHarvestWorker, workerJob, clampWorkerLevel, harvestCarryCap, harvestCartMult,
  workerSpeedMult, harvestCartScale, workerUpgradeCost,
  migrateHarvestWorkers, migrateWorkerLevels, hiredHarvestIds,
  pickNearestPlot, assignHarvestTargets,
} from './workers.js';
import { migrateWorkers } from './pest.js';

const bud = (x, z) => ({ x, z, sp: 'rose', stage: 2, wilted: false });

test('three extra harvest workers can be hired beside the original', () => {
  assert.deepEqual(HARVEST_WORKER_IDS, ['harvest', 'harvest2', 'harvest3', 'harvest4']);
  assert.equal(HARVEST_WORKER_IDS.length, 4);
  assert.equal(WORKER_NAMES.harvest, '민수');
  assert.equal(WORKER_NAMES.harvest2, '수진');
  assert.equal(WORKER_NAMES.harvest3, '준호');
  assert.equal(WORKER_NAMES.harvest4, '하은');
  assert.ok(WORKER_IDS.includes('harvest4'));
  assert.equal(isHarvestWorker('harvest3'), true);
  assert.equal(isHarvestWorker('water'), false);
  assert.equal(workerJob('harvest2'), 'harvest');
  assert.equal(workerJob('weed'), 'weed');
});

test('old saves keep the original harvest worker and leave extras unhired at level 1', () => {
  const old = JSON.parse(JSON.stringify({ v: 3, S: { workers: { water: true, harvest: true }, gold: 10 } }));
  const workers = migrateHarvestWorkers(migrateWorkers(old.S.workers));
  assert.equal(workers.harvest, true);
  assert.equal(workers.water, true);
  assert.equal(workers.pest, false);
  assert.equal(workers.harvest2, false);
  assert.equal(workers.harvest3, false);
  assert.equal(workers.harvest4, false);
  const levels = migrateWorkerLevels(old.S.workerLevels);
  assert.equal(levels.harvest, 1);
  assert.equal(levels.harvest2, 1);
  assert.equal(levels.water, 1);
  assert.equal(workers.plant, false);
  assert.equal(levels.plant, 1);
  assert.equal(old.S.workers.harvest2, undefined);
  assert.equal(old.S.workerLevels, undefined);
});

test('harvest cart capacity grows with worker level', () => {
  assert.equal(WORKER_LEVEL_MAX, 3);
  assert.equal(harvestCartMult(1), 1);
  assert.equal(harvestCartMult(2), 1.5);
  assert.equal(harvestCartMult(3), 2);
  assert.equal(harvestCarryCap(12, 1), 12);
  assert.equal(harvestCarryCap(30, 1), 30);
  assert.equal(harvestCarryCap(80, 1), 80);
  assert.equal(harvestCarryCap(30, 2), 45);
  assert.equal(harvestCarryCap(80, 2), 120);
  assert.equal(harvestCarryCap(30, 3), 60);
  assert.equal(harvestCarryCap(80, 3), 160);
  assert.equal(harvestCarryCap(80, undefined), 80);
  assert.equal(clampWorkerLevel(0), 1);
  assert.equal(clampWorkerLevel(8), 3);
});

test('non-harvest workers work faster after leveling, and carts look bigger', () => {
  assert.equal(workerSpeedMult(1), 1);
  assert.equal(workerSpeedMult(2), 1.15);
  assert.equal(workerSpeedMult(3), 1.3);
  assert.equal(harvestCartScale(1), 1);
  assert.ok(harvestCartScale(2) > harvestCartScale(1));
  assert.ok(harvestCartScale(3) > harvestCartScale(2));
});

test('worker upgrades cost more at higher levels and follow difficulty wage scale', () => {
  assert.equal(workerUpgradeCost(1, 1), 400000);
  assert.equal(workerUpgradeCost(2, 1), 900000);
  assert.equal(workerUpgradeCost(3, 1), 0);
  assert.equal(workerUpgradeCost(1, 0.35), 140000);
  assert.equal(workerUpgradeCost(1, 0.7), 280000);
});

test('several harvest workers never claim the same bed', () => {
  const plots = [bud(0, 0), bud(2, 0), bud(4, 0), bud(1, 3)];
  const canHarvest = (p) => p.sp && !p.wilted && p.stage === 2;
  const assigned = assignHarvestTargets(
    [
      { id: 'harvest', pos: { x: 0, z: 0 } },
      { id: 'harvest2', pos: { x: 0.2, z: 0 } },
      { id: 'harvest3', pos: { x: 4, z: 0 } },
      { id: 'harvest4', pos: { x: 1, z: 3 } },
    ],
    plots,
    new Set(),
    canHarvest,
  );
  const indexes = assigned.map((a) => a.index);
  assert.equal(new Set(indexes).size, indexes.length);
  assert.deepEqual(indexes, [0, 1, 2, 3]);
});

test('a claimed bed is skipped so two workers do not harvest it twice', () => {
  const plots = [bud(0, 0), bud(3, 0)];
  const claimed = new Set([0]);
  const next = pickNearestPlot(plots, { x: 0, z: 0 }, claimed, (p) => p.stage === 2);
  assert.equal(next, 1);
  const none = pickNearestPlot(plots, { x: 0, z: 0 }, new Set([0, 1]), (p) => p.stage === 2);
  assert.equal(none, null);
});

test('hiredHarvestIds lists only hired harvest crew', () => {
  assert.deepEqual(hiredHarvestIds({ harvest: true, harvest3: true, water: true }), ['harvest', 'harvest3']);
  assert.deepEqual(hiredHarvestIds({}), []);
});
