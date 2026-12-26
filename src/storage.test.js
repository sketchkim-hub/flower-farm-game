import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_SKILL_MAX, storageSkillLevel, storageMultiplier, coolerBaseCap, coolerCapacity,
} from './storage.js';
import { PASSIVES } from './data.js';

test('storage skill ranks are 1x, 2x, 3x of current cooler capacity', () => {
  assert.equal(STORAGE_SKILL_MAX, 2);
  assert.equal(PASSIVES.storage.max, 2);
  assert.equal(storageMultiplier(0), 1);
  assert.equal(storageMultiplier(1), 2);
  assert.equal(storageMultiplier(2), 3);
  assert.equal(storageMultiplier(9), 3);
  assert.equal(storageSkillLevel(undefined), 0);
  assert.equal(storageSkillLevel(-1), 0);
});

test('base cooler capacity still follows expansion and extra buildings', () => {
  assert.equal(coolerBaseCap({}), 200);
  assert.equal(coolerBaseCap({ coolerPlus: true }), 500);
  assert.equal(coolerBaseCap({ extraCoolers: 2 }), 700);
  assert.equal(coolerBaseCap({ coolerPlus: true, extraCoolers: 3 }), 1250);
});

test('storage skill multiplies the current cooler total, including expansions', () => {
  assert.equal(coolerCapacity({ storageSkill: 0 }), 200);
  assert.equal(coolerCapacity({ storageSkill: 1 }), 400);
  assert.equal(coolerCapacity({ storageSkill: 2 }), 600);
  assert.equal(coolerCapacity({ coolerPlus: true, extraCoolers: 1, storageSkill: 1 }), 1500);
  assert.equal(coolerCapacity({ coolerPlus: true, extraCoolers: 1, storageSkill: 2 }), 2250);
});

test('old saves without the storage skill stay at 1x', () => {
  const old = JSON.parse(JSON.stringify({ v: 3, S: { owned: { coolerPlus: true }, coolers: [{}], passives: { postHarvest: 1 } } }));
  const skill = old.S.passives.storage;
  assert.equal(skill, undefined);
  assert.equal(coolerCapacity({
    coolerPlus: !!old.S.owned.coolerPlus,
    extraCoolers: (old.S.coolers || []).length,
    storageSkill: skill,
  }), 750);
});
