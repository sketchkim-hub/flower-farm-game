import test from 'node:test';
import assert from 'node:assert/strict';
import { addLocalDays, localDateKey } from './localDate.js';
import {
  CHECKIN_CYCLE, CHECKIN_REWARDS, emptyCheckin, normalizeCheckin, nextCheckinDay,
  canClaimCheckin, claimCheckin, grantCheckinReward, shouldPromptCheckin, markCheckinPrompted,
  checkinHtml, rewardForDay,
} from './checkin.js';

test('local date keys use the player calendar day', () => {
  assert.equal(localDateKey(new Date(2026, 11, 19, 23, 59)), '2026-12-19');
  assert.equal(localDateKey(new Date(2026, 11, 20, 0, 0)), '2026-12-20');
  assert.equal(addLocalDays('2026-12-31', 1), '2027-01-01');
});

test('a fresh or legacy save starts at day 1 and can claim once', () => {
  const today = '2026-12-19';
  assert.equal(nextCheckinDay(undefined, today), 1);
  assert.equal(nextCheckinDay({}, today), 1);
  assert.equal(canClaimCheckin(null, today), true);
  const first = claimCheckin(undefined, today);
  assert.equal(first.ok, true);
  assert.equal(first.day, 1);
  assert.deepEqual(first.reward, CHECKIN_REWARDS[0]);
  assert.equal(first.state.lastDate, today);
  assert.equal(first.state.cycleDay, 1);
  const again = claimCheckin(first.state, today);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already');
  assert.equal(canClaimCheckin(first.state, today), false);
});

test('the next local day advances the 7-day cycle', () => {
  let state = emptyCheckin();
  let day = '2026-12-19';
  for (let i = 1; i <= 6; i++) {
    const got = claimCheckin(state, day);
    assert.equal(got.ok, true);
    assert.equal(got.day, i);
    state = got.state;
    day = addLocalDays(day, 1);
  }
  const seventh = claimCheckin(state, day);
  assert.equal(seventh.day, 7);
  assert.equal(seventh.reward.gems, 8);
});

test('claiming day 7 wraps back to day 1 on the next local day', () => {
  let state = emptyCheckin();
  let day = '2026-12-19';
  for (let i = 1; i <= 7; i++) {
    const got = claimCheckin(state, day);
    assert.equal(got.day, i);
    state = got.state;
    day = addLocalDays(day, 1);
  }
  assert.equal(nextCheckinDay(state, day), 1);
  const wrap = claimCheckin(state, day);
  assert.equal(wrap.ok, true);
  assert.equal(wrap.day, 1);
  assert.equal(wrap.wrapped, true);
  assert.equal(wrap.state.cycleDay, 1);
});

test('skipping a local day resets the cycle to day 1', () => {
  const first = claimCheckin(emptyCheckin(), '2026-12-19');
  assert.equal(nextCheckinDay(first.state, '2026-12-21'), 1);
  const missed = claimCheckin(first.state, '2026-12-21');
  assert.equal(missed.ok, true);
  assert.equal(missed.day, 1);
});

test('legacy check-in blobs are normalized without throwing', () => {
  assert.deepEqual(normalizeCheckin(undefined), emptyCheckin());
  assert.deepEqual(normalizeCheckin({ lastDate: 'nope', cycleDay: 99 }), emptyCheckin());
  const kept = normalizeCheckin({ lastDate: '2026-12-18', cycleDay: 4, extra: true });
  assert.equal(kept.lastDate, '2026-12-18');
  assert.equal(kept.cycleDay, 4);
  const farm = { gold: 10, seeds: { tulip: 1 }, fert: 0, tonic: 0, pesticide: 0 };
  const gems = grantCheckinReward(farm, rewardForDay(7));
  assert.equal(gems, 8);
  assert.equal(farm.gold, 10 + 200000);
  assert.equal(farm.seeds.lily, 2);
  assert.equal(farm.fert, 2);
  assert.equal(farm.tonic, 1);
});

test('the check-in prompt waits for the tutorial and does not repeat the same day', () => {
  const today = '2026-12-19';
  assert.equal(shouldPromptCheckin(emptyCheckin(), today, { tutorialDone: false }), false);
  assert.equal(shouldPromptCheckin(emptyCheckin(), today, { tutorialOn: true }), false);
  assert.equal(shouldPromptCheckin(emptyCheckin(), today, { tutorialDone: true }), true);
  const prompted = markCheckinPrompted(emptyCheckin(), today);
  assert.equal(shouldPromptCheckin(prompted, today, { tutorialDone: true }), false);
  const claimed = claimCheckin(prompted, today);
  assert.equal(shouldPromptCheckin(claimed.state, today, { tutorialDone: true }), false);
  assert.match(checkinHtml(emptyCheckin(), today), /7일 출석 보상/);
  assert.match(checkinHtml(emptyCheckin(), today), /1일차 보상 받기/);
  assert.equal(CHECKIN_CYCLE, 7);
  assert.equal(CHECKIN_REWARDS.length, 7);
});
