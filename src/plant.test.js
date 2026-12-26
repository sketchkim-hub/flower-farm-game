import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOWERS, PLANTABLE } from './data.js';
import {
  PLANT_WAGE_BASE, plantWage, plotReadyForSeed, seedFitsPlot, choosePlantSeed,
  canPlantPlot, applyWorkerPlant, anyPlantableSeed,
} from './plant.js';
import { WORKER_IDS, WORKER_NAMES, migrateHarvestWorkers, migrateWorkerLevels } from './workers.js';
import { migrateWorkers } from './pest.js';

const empty = (extra = {}) => ({ tilled: true, sp: null, weeds: false, wilted: false, frozen: false, rough: null, gh: false, land: 'base', ...extra });

test('planting worker pay matches other field workers', () => {
  assert.equal(PLANT_WAGE_BASE, 90000);
  assert.equal(plantWage(1), 90000);
  assert.equal(plantWage(0.7), 63000);
  assert.equal(plantWage(0.35), 31000); // 90000×0.35 가 부동소수로 31499.99… 라 천 원 단위는 31,000
});

test('spring outdoor planting only uses in-season owned seeds', () => {
  const plot = empty();
  const seeds = { tulip: 2, sunflower: 4, rose: 1 };
  assert.equal(seedFitsPlot(FLOWERS.tulip, plot, 0), true);
  assert.equal(seedFitsPlot(FLOWERS.sunflower, plot, 0), false);
  assert.equal(choosePlantSeed(plot, seeds, FLOWERS, PLANTABLE, 0, null, { vinyl: false }), 'tulip');
  assert.equal(choosePlantSeed(plot, { sunflower: 4 }, FLOWERS, PLANTABLE, 0, null, { vinyl: false }), null);
});

test('greenhouse accepts any owned plantable seed, preferring in-season stock', () => {
  const plot = empty({ gh: true, land: 'gh1' });
  assert.equal(seedFitsPlot(FLOWERS.sunflower, plot, 0), true);
  assert.equal(choosePlantSeed(plot, { sunflower: 5, tulip: 1 }, FLOWERS, PLANTABLE, 0, null, { vinyl: false }), 'tulip');
  assert.equal(choosePlantSeed(plot, { sunflower: 5 }, FLOWERS, PLANTABLE, 0, null, { vinyl: false }), 'sunflower');
});

test('winter outdoor needs a vinyl tunnel; vinyl winter can plant owned seeds', () => {
  const outdoor = empty();
  const vinyl = empty({ land: 'base' });
  assert.equal(plotReadyForSeed(outdoor, { season: 3, vinyl: false }), false);
  assert.equal(plotReadyForSeed(vinyl, { season: 3, vinyl: true }), true);
  assert.equal(choosePlantSeed(outdoor, { tulip: 2 }, FLOWERS, PLANTABLE, 3, null, { vinyl: false }), null);
  assert.equal(canPlantPlot(vinyl, { tulip: 2 }, FLOWERS, PLANTABLE, { season: 3, vinyl: true }), true);
  assert.equal(choosePlantSeed(vinyl, { tulip: 2 }, FLOWERS, PLANTABLE, 3, null, { vinyl: true }), 'tulip');
});

test('locked, frozen, occupied, weedy, rough, and untilled beds are skipped', () => {
  const seeds = { tulip: 3 };
  const opts = { season: 0, vinyl: false };
  assert.equal(canPlantPlot(empty(), seeds, FLOWERS, PLANTABLE, { ...opts, locked: true }), false);
  assert.equal(canPlantPlot(empty({ frozen: true, wilted: true, sp: 'tulip' }), seeds, FLOWERS, PLANTABLE, opts), false);
  assert.equal(canPlantPlot(empty({ sp: 'rose' }), seeds, FLOWERS, PLANTABLE, opts), false);
  assert.equal(canPlantPlot(empty({ weeds: true }), seeds, FLOWERS, PLANTABLE, opts), false);
  assert.equal(canPlantPlot(empty({ rough: 'rock' }), seeds, FLOWERS, PLANTABLE, opts), false);
  assert.equal(canPlantPlot(empty({ tilled: false }), seeds, FLOWERS, PLANTABLE, opts), false);
});

test('the worker spends one owned seed and leaves the plot planted', () => {
  const plot = empty();
  const result = applyWorkerPlant(plot, { tulip: 2, rose: 1 }, FLOWERS, PLANTABLE, { season: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.seed, 'tulip');
  assert.equal(result.seeds.tulip, 1);
  assert.equal(plot.sp, 'tulip');
  assert.equal(plot.stage, 0);
});

test('no seeds or no empty beds leaves the worker idle', () => {
  const plots = [empty({ sp: 'rose' }), empty({ weeds: true })];
  assert.equal(anyPlantableSeed(plots, { tulip: 2 }, FLOWERS, PLANTABLE, () => ({ season: 0 })), false);
  assert.equal(anyPlantableSeed([empty()], { sunflower: 2 }, FLOWERS, PLANTABLE, () => ({ season: 0 })), false);
  assert.equal(anyPlantableSeed([empty()], { tulip: 1 }, FLOWERS, PLANTABLE, () => ({ season: 0 })), true);
});

test('preferred selected seed is used when it fits the plot', () => {
  const plot = empty();
  assert.equal(choosePlantSeed(plot, { tulip: 1, rose: 4 }, FLOWERS, PLANTABLE, 0, 'rose', { vinyl: false }), 'rose');
  assert.equal(choosePlantSeed(plot, { tulip: 1, sunflower: 4 }, FLOWERS, PLANTABLE, 0, 'sunflower', { vinyl: false }), 'tulip');
});

test('old saves leave the planting worker unhired at level 1', () => {
  const old = JSON.parse(JSON.stringify({ v: 3, S: { workers: { water: true, harvest: true } } }));
  const workers = migrateHarvestWorkers(migrateWorkers(old.S.workers));
  assert.equal(workers.plant, false);
  assert.equal(old.S.workers.plant, undefined);
  assert.equal(WORKER_NAMES.plant, '예린');
  assert.ok(WORKER_IDS.includes('plant'));
  assert.equal(migrateWorkerLevels(old.S.workerLevels).plant, 1);
});
