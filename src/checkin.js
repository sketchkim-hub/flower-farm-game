// 7일 출석 보상. 현지 달력 날짜(YYYY-MM-DD)마다 한 번, 어제 받았으면 다음 날로 이어지고
// 하루를 건너뛰면 1일차부터 다시 시작합니다. 7일차를 받은 다음 출석은 1일차로 돌아갑니다.
//
// 보상은 상점 경제(PR #20)에 맞춥니다. 현금은 시작 자금·시설값에 비해 작고,
// 보석은 소모품 몇 개 값(1개 ≈ 현금 4,000원)만 줍니다. 성장·판매 배율은 올리지 않습니다.

import { FLOWERS } from './data.js';
import { won } from './economy.js';
import { isNextLocalDay } from './localDate.js';

export const CHECKIN_CYCLE = 7;

export const CHECKIN_REWARDS = [
  { day: 1, gold: 50000, seeds: { tulip: 3 }, fert: 0, tonic: 0, spray: 0, gems: 0, title: '첫 출석' },
  { day: 2, gold: 80000, seeds: {}, fert: 3, tonic: 0, spray: 0, gems: 0, title: '이틀째' },
  { day: 3, gold: 0, seeds: { gerbera: 3 }, fert: 0, tonic: 0, spray: 0, gems: 2, title: '사흘째' },
  { day: 4, gold: 100000, seeds: {}, fert: 0, tonic: 2, spray: 0, gems: 0, title: '나흘째' },
  { day: 5, gold: 0, seeds: { rose: 2 }, fert: 2, tonic: 0, spray: 0, gems: 3, title: '닷새째' },
  { day: 6, gold: 120000, seeds: {}, fert: 0, tonic: 0, spray: 2, gems: 0, title: '엿새째' },
  { day: 7, gold: 200000, seeds: { lily: 2 }, fert: 2, tonic: 1, spray: 0, gems: 8, title: '이레째 선물' },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function emptyCheckin() {
  return { lastDate: '', cycleDay: 0, promptedDate: '' };
}

export function normalizeCheckin(raw) {
  const base = emptyCheckin();
  if (!raw || typeof raw !== 'object') return base;
  const lastDate = DATE_RE.test(raw.lastDate) ? raw.lastDate : '';
  let cycleDay = Math.floor(Number(raw.cycleDay) || 0);
  if (!Number.isFinite(cycleDay) || cycleDay < 0 || cycleDay > CHECKIN_CYCLE) cycleDay = 0;
  if (!lastDate) cycleDay = 0;
  const promptedDate = DATE_RE.test(raw.promptedDate) ? raw.promptedDate : '';
  return { lastDate, cycleDay, promptedDate };
}

export function claimedToday(state, today) {
  return normalizeCheckin(state).lastDate === today;
}

export function nextCheckinDay(state, today) {
  const s = normalizeCheckin(state);
  if (s.lastDate === today) return s.cycleDay || 1;
  if (!s.lastDate || s.cycleDay <= 0) return 1;
  if (isNextLocalDay(s.lastDate, today)) return s.cycleDay >= CHECKIN_CYCLE ? 1 : s.cycleDay + 1;
  return 1;
}

export function canClaimCheckin(state, today) {
  return !!today && !claimedToday(state, today);
}

export function shouldPromptCheckin(state, today, { tutorialDone = true, tutorialOn = false } = {}) {
  if (!tutorialDone || tutorialOn) return false;
  if (!canClaimCheckin(state, today)) return false;
  return normalizeCheckin(state).promptedDate !== today;
}

export function markCheckinPrompted(state, today) {
  const s = normalizeCheckin(state);
  return { ...s, promptedDate: today };
}

export function rewardForDay(day) {
  const i = Math.min(CHECKIN_CYCLE, Math.max(1, Math.floor(Number(day) || 1))) - 1;
  return CHECKIN_REWARDS[i];
}

export function claimCheckin(state, today) {
  const s = normalizeCheckin(state);
  if (!today || !DATE_RE.test(today)) return { ok: false, reason: 'bad-date', state: s };
  if (s.lastDate === today) return { ok: false, reason: 'already', state: s, day: s.cycleDay || 1 };
  const day = nextCheckinDay(s, today);
  const reward = rewardForDay(day);
  return {
    ok: true,
    day,
    reward,
    wrapped: s.cycleDay >= CHECKIN_CYCLE && day === 1,
    state: { lastDate: today, cycleDay: day, promptedDate: today },
  };
}

export function grantCheckinReward(farm, reward) {
  if (!farm || !reward) return 0;
  farm.gold = (farm.gold || 0) + (reward.gold || 0);
  farm.seeds = { ...(farm.seeds || {}) };
  for (const [k, n] of Object.entries(reward.seeds || {})) farm.seeds[k] = (farm.seeds[k] || 0) + n;
  farm.fert = (farm.fert || 0) + (reward.fert || 0);
  farm.tonic = (farm.tonic || 0) + (reward.tonic || 0);
  farm.pesticide = (farm.pesticide || 0) + (reward.spray || 0);
  return reward.gems || 0;
}

export function rewardBits(reward) {
  if (!reward) return [];
  const bits = [];
  if (reward.gold) bits.push(`💰 ${won(reward.gold)}`);
  for (const [k, n] of Object.entries(reward.seeds || {})) {
    const f = FLOWERS[k];
    bits.push(`${f ? `${f.icon} ${f.name}` : k} 씨앗 ${n}`);
  }
  if (reward.fert) bits.push(`🧪 비료 ${reward.fert}포`);
  if (reward.tonic) bits.push(`💚 영양제 ${reward.tonic}병`);
  if (reward.spray) bits.push(`🧴 농약 ${reward.spray}병`);
  if (reward.gems) bits.push(`💎 보석 ${reward.gems}`);
  return bits;
}

export function checkinHtml(state, today) {
  const s = normalizeCheckin(state);
  const claimed = claimedToday(s, today);
  const todayDay = nextCheckinDay(s, today);
  const reward = rewardForDay(todayDay);
  const days = CHECKIN_REWARDS.map((r) => {
    const done = claimed ? r.day <= s.cycleDay : r.day < todayDay;
    const current = r.day === todayDay;
    const cls = ['checkin-day', done ? 'done' : '', current ? 'today' : '', r.day === 7 ? 'jackpot' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}"><b>${r.day}일</b><span>${r.gems ? '💎' : r.gold ? '💰' : '🌱'}</span><small>${done ? '받음' : current ? (claimed ? '오늘' : '오늘') : ''}</small></div>`;
  }).join('');
  const action = claimed
    ? `<p class="muted">오늘은 이미 받았어요. 내일 다시 만나요!</p><button class="btn checkin-claim" disabled>오늘 출석 완료</button>`
    : `<button class="btn checkin-claim" id="checkinClaim">🎁 ${todayDay}일차 보상 받기</button>`;
  return `<div class="checkin">
    <h2>📅 7일 출석 보상</h2>
    <p class="muted">현지 날짜마다 한 번 받을 수 있어요. 어제 받았으면 다음 날로 이어지고, 하루를 건너뛰면 1일차부터 다시 시작해요. 7일차 다음에는 다시 1일차예요.</p>
    <div class="checkin-days">${days}</div>
    <div class="item offer checkin-today">
      <div class="t">${reward.title} · ${todayDay}일차</div>
      <div class="d">${rewardBits(reward).join(' · ')}</div>
    </div>
    ${action}
  </div>`;
}
