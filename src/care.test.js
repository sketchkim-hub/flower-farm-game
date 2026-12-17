import test from 'node:test';
import assert from 'node:assert/strict';
import { careShape, careFootprint, careApplyPlan } from './care.js';
import { PASSIVES } from './data.js';

function field() {
  const plots = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) plots.push({ x: -3.25 + c * 1.3, z: 0.5 + r * 1.3, land: 'base' });
  }
  return plots;
}
const at = (c, r) => r * 6 + c;
// 밭 남쪽에서 북쪽(yaw = π)을 봄. 앞쪽은 z가 작아지는 쪽
const faceNorth = Math.PI;

test('care ranks are 1×1, 1×2, 2×2, 3×3', () => {
  assert.deepEqual(careShape(0), { cols: 1, rows: 1 });
  assert.deepEqual(careShape(1), { cols: 1, rows: 2 });
  assert.deepEqual(careShape(2), { cols: 2, rows: 2 });
  assert.deepEqual(careShape(3), { cols: 3, rows: 3 });
  assert.deepEqual(careShape(9), { cols: 3, rows: 3 });
  assert.deepEqual(careShape(-2), { cols: 1, rows: 1 });
});

test('rank 0 covers only the aimed plot', () => {
  const plots = field();
  const o = at(2, 2);
  const ids = careFootprint(plots, o, faceNorth, 0, { x: plots[o].x, z: plots[o].z + 1 });
  assert.deepEqual(ids, [o]);
});

test('rank 1 is the aimed plot plus one plot ahead', () => {
  const plots = field();
  const o = at(2, 2);
  const ids = careFootprint(plots, o, faceNorth, 1, { x: plots[o].x, z: plots[o].z + 1 });
  assert.deepEqual(ids, [o, at(2, 1)]);
});

test('rank 2 is a 2×2 block beside and ahead of the aimed plot', () => {
  const plots = field();
  const o = at(2, 2);
  const ids = careFootprint(plots, o, faceNorth, 2, { x: plots[o].x, z: plots[o].z + 1 });
  assert.equal(ids[0], o);
  assert.equal(ids.length, 4);
  assert.deepEqual(new Set(ids), new Set([o, at(2, 1), at(1, 2), at(1, 1)]));
});

test('rank 3 is a 3×3 centered on the aimed plot', () => {
  const plots = field();
  const o = at(2, 2);
  const ids = careFootprint(plots, o, faceNorth, 3, { x: plots[o].x, z: plots[o].z + 1 });
  assert.equal(ids[0], o);
  assert.equal(ids.length, 9);
  const want = [];
  for (let r = 1; r <= 3; r++) for (let c = 1; c <= 3; c++) want.push(at(c, r));
  assert.deepEqual(new Set(ids), new Set(want));
});

test('a 1×2 at the north edge shifts back onto the field', () => {
  const plots = field();
  const o = at(2, 0);
  const ids = careFootprint(plots, o, faceNorth, 1, { x: plots[o].x, z: plots[o].z + 1 });
  assert.deepEqual(new Set(ids), new Set([o, at(2, 1)]));
});

test('plots on another field are not included', () => {
  const plots = field();
  const o = at(2, 2);
  plots.push({ x: plots[o].x + 1.3, z: plots[o].z, land: 'north' });
  const ids = careFootprint(plots, o, faceNorth, 3, { x: plots[o].x, z: plots[o].z + 1 });
  assert.equal(ids.length, 9);
  assert.ok(ids.every((i) => plots[i].land === 'base'));
});

test('greenhouse beds use their own spacing', () => {
  const zs = [2, 0.8, -0.4, -1.6, -2.8];
  const xs = [-1.6, 1.6];
  const plots = [];
  for (const z of zs) for (const x of xs) plots.push({ x, z, land: 'gh1' });
  const o = plots.findIndex((p) => p.x === -1.6 && p.z === 0.8);
  // yaw 0 faces +z, so the next bed is z = 2
  const line = careFootprint(plots, o, 0, 1, { x: -1.6, z: 0.8 - 1 });
  assert.equal(line.length, 2);
  assert.equal(plots[line[1]].z, 2);
  const block = careFootprint(plots, o, 0, 3, { x: -1.6, z: 0.8 - 1 });
  assert.ok(block.length >= 4);
  assert.ok(block.every((i) => plots[i].land === 'gh1'));
  assert.ok(block.some((i) => plots[i].x === 1.6));
});

test('one item covers every eligible plot and is not spent on an empty area', () => {
  const many = careApplyPlan([0, 1, 2, 3], [0, 2, 3], 1);
  assert.equal(many.cost, 1);
  assert.deepEqual(many.apply, [0, 2, 3]);
  assert.equal(careApplyPlan([0, 1], [], 4).cost, 0);
  assert.equal(careApplyPlan([0], [0], 0).cost, 0);
});

test('old saves load the new skills at rank 0 (1×1)', () => {
  for (const id of ['tonicCare', 'fertCare', 'sprayCare']) assert.equal(PASSIVES[id].max, 3);
  const base = Object.fromEntries(Object.keys(PASSIVES).map((k) => [k, 0]));
  const old = { greenThumb: 2, irrigation: 1 };
  const merged = { ...base, ...old };
  assert.equal(merged.tonicCare, 0);
  assert.equal(merged.fertCare, 0);
  assert.equal(merged.sprayCare, 0);
  assert.equal(merged.greenThumb, 2);
  assert.equal(merged.irrigation, 1);
  assert.deepEqual(careShape(merged.sprayCare), { cols: 1, rows: 1 });
});

test('skill text names the coverage at every rank', () => {
  for (const id of ['tonicCare', 'fertCare', 'sprayCare']) {
    for (let l = 0; l <= 3; l++) {
      const { cols, rows } = careShape(l);
      assert.match(PASSIVES[id].desc(l), new RegExp(`${cols}×${rows}칸`));
    }
  }
});
