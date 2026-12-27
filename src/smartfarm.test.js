import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SMARTFARM_SKILL, STAGES, TOTAL_REAL_COST, emptySmartfarm, normalizeSmartfarm,
  skillUnlockStatus, learnSkill, stageCost, totalCost, scaledCost,
  canStartStage, startStage, tickConstruction, finishConstruction,
  climateStable, waterStable, applyClimateControl, cycleAquaponics, feedFish,
  tickSmartfarmDay, solveDiagnosis, DIAGNOSIS_CARDS, expertiseMet,
  completeHarvestOrder, harvestHydro, plantHydro, visitorIncome, shopIncome,
  applySaveMerge, CLIMATE_RANGE,
} from './smartfarm.js';

test('final skill needs glass greenhouse, greenhouse care 2, Lv.10 and 3 skill points', () => {
  assert.equal(SMARTFARM_SKILL.sp, 3);
  assert.equal(SMARTFARM_SKILL.level, 10);
  assert.equal(skillUnlockStatus({ ownedGh2: false, greenhouseSkill: 2, level: 10, sp: 3 }).reason, 'gh2');
  assert.equal(skillUnlockStatus({ ownedGh2: true, greenhouseSkill: 1, level: 10, sp: 3 }).reason, 'greenhouse');
  assert.equal(skillUnlockStatus({ ownedGh2: true, greenhouseSkill: 2, level: 9, sp: 3 }).reason, 'level');
  assert.equal(skillUnlockStatus({ ownedGh2: true, greenhouseSkill: 2, level: 10, sp: 2 }).reason, 'sp');
  assert.equal(skillUnlockStatus({ ownedGh2: true, greenhouseSkill: 2, level: 10, sp: 3 }).ok, true);
  const sf = emptySmartfarm();
  const learned = learnSkill(sf, { ownedGh2: true, greenhouseSkill: 2, level: 10, sp: 3 });
  assert.equal(learned.ok, true);
  assert.equal(sf.learned, true);
  assert.equal(learnSkill(sf, { ownedGh2: true, greenhouseSkill: 2, level: 10, sp: 3 }).reason, 'learned');
});

test('six quest stages cost 300 million on realistic and follow facility price scales', () => {
  assert.equal(STAGES.length, 6);
  assert.equal(TOTAL_REAL_COST, 300000000);
  assert.deepEqual(STAGES.map((s) => s.cost), [30000000, 60000000, 40000000, 80000000, 50000000, 40000000]);
  assert.equal(stageCost(1, 'hard'), 30000000);
  assert.equal(stageCost(1, 'normal'), 15000000);
  assert.equal(stageCost(1, 'easy'), 4500000);
  assert.equal(totalCost('hard'), 300000000);
  assert.equal(totalCost('normal'), 150000000);
  assert.equal(totalCost('easy'), 45000000);
  assert.equal(scaledCost(50000000, 'easy'), 7500000);
});

test('quest stages advance in order after expertise and construction days', () => {
  const sf = emptySmartfarm();
  sf.learned = true;
  assert.equal(canStartStage(sf, 2, 1e9, 'hard').reason, 'order');
  const s1 = startStage(sf, 1, 1e9, 'hard');
  assert.equal(s1.ok, true);
  assert.equal(s1.gold, 1e9 - 30000000);
  assert.equal(sf.constructing, 1);
  tickConstruction(sf);
  assert.equal(sf.stage, 0);
  tickConstruction(sf);
  assert.equal(sf.stage, 1);
  assert.equal(canStartStage(sf, 2, 1e9, 'hard').reason, 'expertise');
  sf.climateDays = 3;
  assert.equal(expertiseMet(sf, 2), true);
  const s2 = startStage(sf, 2, 1e9, 'easy');
  assert.equal(s2.ok, true);
  assert.equal(s2.cost, 9000000);
  finishConstruction(sf);
  assert.equal(sf.stage, 2);
  sf.diagnosed = ['burn', 'wilt', 'dry'];
  assert.equal(expertiseMet(sf, 3), true);
  startStage(sf, 3, 1e9, 'hard');
  finishConstruction(sf);
  sf.waterDays = 3;
  startStage(sf, 4, 1e9, 'hard');
  finishConstruction(sf);
  sf.env.temp = 23; sf.env.humidity = 64; sf.env.ec = 1.6; sf.env.ph = 6.2;
  sf.aqua.ammonia = 0.2; sf.aqua.nitrite = 0.1; sf.aqua.nitrate = 12; sf.aqua.oxygen = 7;
  assert.equal(expertiseMet(sf, 5), true);
  startStage(sf, 5, 1e9, 'hard');
  finishConstruction(sf);
  assert.equal(canStartStage(sf, 6, 1e9, 'hard').reason, 'expertise');
  sf.stock.lettuce = 6;
  assert.equal(completeHarvestOrder(sf).ok, true);
  startStage(sf, 6, 1e9, 'hard');
  finishConstruction(sf);
  assert.equal(sf.stage, 6);
  assert.equal(sf.opened, true);
  assert.equal(sf.title, '스마트팜 농장주');
});

test('climate and nutrient ranges drive stability and daily records', () => {
  const sf = emptySmartfarm();
  sf.learned = true;
  sf.stage = 2;
  sf.env.temp = 23; sf.env.humidity = 64; sf.env.ec = 1.6; sf.env.ph = 6.2;
  assert.equal(climateStable(sf.env, 2), true);
  sf.env.temp = 30;
  assert.equal(climateStable(sf.env, 2), false);
  applyClimateControl(sf, { temp: 23, humidity: 65, ec: 1.6, ph: 6.2 });
  assert.ok(Math.abs(sf.env.temp - 23) < 4);
  sf.env.ec = 2.6;
  assert.equal(climateStable(sf.env, 3), false);
  sf.env.ec = 1.6;
  sf.env.ph = 5.2;
  assert.equal(climateStable(sf.env, 3), false);
  assert.ok(CLIMATE_RANGE.ec.min < CLIMATE_RANGE.ec.max);
});

test('aquaponics cycle turns feed into nitrate that plants absorb', () => {
  const sf = emptySmartfarm();
  sf.stage = 4;
  sf.beds[0] = { crop: 'lettuce', growth: 1, ready: false };
  sf.aqua.ammonia = 0.1;
  sf.aqua.nitrite = 0.1;
  sf.aqua.nitrate = 10;
  sf.aqua.oxygen = 7;
  feedFish(sf, 5);
  assert.ok(sf.aqua.ammonia > 0.1);
  const beforeN = sf.aqua.nitrate;
  cycleAquaponics(sf);
  cycleAquaponics(sf);
  cycleAquaponics(sf);
  assert.ok(sf.aqua.nitrate !== beforeN || sf.cycleNote.length > 0);
  assert.equal(typeof waterStable(sf.aqua), 'boolean');
  sf.aqua.ammonia = 0.2; sf.aqua.nitrite = 0.1; sf.aqua.nitrate = 12; sf.aqua.oxygen = 7;
  assert.equal(waterStable(sf.aqua), true);
  sf.aqua.ammonia = 1.4;
  assert.equal(waterStable(sf.aqua), false);
});

test('diagnosis cards accept the matching cause and reject a wrong one', () => {
  const sf = emptySmartfarm();
  sf.stage = 3;
  const card = DIAGNOSIS_CARDS.find((c) => c.id === 'burn');
  assert.equal(solveDiagnosis(sf, 'burn', 'humidLow').ok, false);
  const ok = solveDiagnosis(sf, 'burn', card.answer);
  assert.equal(ok.ok, true);
  assert.ok(sf.diagnosed.includes('burn'));
  assert.ok(sf.encyclopedia.includes('ecph'));
  assert.equal(sf.expertise, 1);
});

test('legacy saves without smartfarm merge to safe defaults and keep indoor flag only after stage 1', () => {
  const empty = normalizeSmartfarm(undefined);
  assert.equal(empty.learned, false);
  assert.equal(empty.stage, 0);
  assert.equal(empty.inside, false);
  assert.equal(empty.beds.length, 6);
  const old = { day: 12, gold: 100, passives: { greenhouse: 2 } };
  const merged = applySaveMerge(old, { ...old });
  assert.equal(merged.stage, 0);
  assert.equal(merged.learned, false);
  const broken = normalizeSmartfarm({ learned: true, stage: 99, inside: true, env: { temp: 'x' }, beds: 'nope', diagnosed: 'x' });
  assert.equal(broken.stage, 6);
  assert.equal(broken.inside, true);
  assert.equal(broken.env.temp, emptySmartfarm().env.temp);
  const indoor = normalizeSmartfarm({ learned: true, stage: 2, inside: true, indoorPos: [1, 0, 4], outdoorPos: [0, 0, 7] });
  assert.equal(indoor.inside, true);
  assert.deepEqual(indoor.indoorPos, [1, 0, 4]);
});

test('hydro harvest, visitor and shop income stay at late-game reward scale', () => {
  const sf = emptySmartfarm();
  sf.stage = 2;
  plantHydro(sf, 0, 'lettuce');
  sf.beds[0].ready = true;
  const h = harvestHydro(sf, 0);
  assert.equal(h.ok, true);
  assert.ok(sf.stock.lettuce >= 1);
  sf.stage = 5;
  sf.env.temp = 23; sf.env.humidity = 64; sf.env.ec = 1.6; sf.env.ph = 6.2;
  const visit = visitorIncome(sf);
  assert.ok(visit > 0 && visit < 200000);
  sf.stage = 6;
  sf.stock.lettuce = 2;
  sf.stock.tea = 1;
  sf.visitors = 12;
  const shop = shopIncome(sf);
  assert.ok(shop > 0 && shop < 200000);
});

test('daily tick spends operating cost after the farm exists and can finish construction', () => {
  const sf = emptySmartfarm();
  sf.learned = true;
  startStage(sf, 1, 1e9, 'hard');
  const d1 = tickSmartfarmDay(sf, { season: 0, weather: 'sun', mode: 'hard' });
  assert.equal(sf.constructLeft, 1);
  const d2 = tickSmartfarmDay(sf, { season: 0, weather: 'sun', mode: 'hard' });
  assert.equal(d2.built, 1);
  assert.equal(sf.stage, 1);
  assert.ok(d2.cost > 0);
  const easy = emptySmartfarm();
  easy.learned = true;
  easy.stage = 1;
  const de = tickSmartfarmDay(easy, { mode: 'easy' });
  const hard = emptySmartfarm();
  hard.learned = true;
  hard.stage = 1;
  const dh = tickSmartfarmDay(hard, { mode: 'hard' });
  assert.ok(de.cost < dh.cost);
  assert.equal(d1.built, 0);
});
