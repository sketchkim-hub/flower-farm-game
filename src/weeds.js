// 잡초: 매일 아침 심어 둔 칸에 돋고, 잡초 낀 칸 옆으로 번진다.
// 계절 인덱스: 0 봄 · 1 여름 · 2 가을 · 3 겨울
// 봄·여름·가을 노지와 온실(봄~가을) 확률은 기존 값을 유지한다.
// 겨울에는 노지·비닐 터널·온실 모두 발생과 번짐이 줄어든다.

export const WEED_SEASON_CHANCE = [0.14, 0.22, 0.12, 0.01];
export const WEED_GREENHOUSE_CHANCE = 0.03;
export const WEED_GREENHOUSE_WINTER_CHANCE = 0.01;
export const WEED_SPREAD_BONUS = 0.25;
export const WEED_SPREAD_BONUS_WINTER = 0.08;
export const WEED_SPREAD_DIST = 1.4;
export const WINTER_SEASON = 3;

export function weedSpawnChance(season, plot = {}) {
  const sea = season | 0;
  if (plot.gh) return sea === WINTER_SEASON ? WEED_GREENHOUSE_WINTER_CHANCE : WEED_GREENHOUSE_CHANCE;
  return WEED_SEASON_CHANCE[sea] ?? WEED_SEASON_CHANCE[0];
}

export function weedSpreadBonus(season) {
  return (season | 0) === WINTER_SEASON ? WEED_SPREAD_BONUS_WINTER : WEED_SPREAD_BONUS;
}

export function weedChance(plot, season, weedyPlots) {
  let c = weedSpawnChance(season, plot);
  const nearby = (weedyPlots || []).some((q) => q && Math.hypot((q.x || 0) - (plot.x || 0), (q.z || 0) - (plot.z || 0)) < WEED_SPREAD_DIST);
  if (nearby) c += weedSpreadBonus(season);
  return c;
}

export function canGrowWeeds(plot, locked = () => false) {
  return !!(plot && plot.sp && !plot.wilted && !plot.weeds && !locked(plot));
}

// 새로 잡초가 난 칸 수를 돌려준다. 이미 난 잡초는 그대로 둔다.
export function applyWeedGrowth(plots, season, opts = {}) {
  const random = opts.random || Math.random;
  const locked = opts.locked || (() => false);
  const list = plots || [];
  const weedy = list.filter((p) => p && p.weeds);
  let n = 0;
  for (const p of list) {
    if (!canGrowWeeds(p, locked)) continue;
    if (random() < weedChance(p, season, weedy)) {
      p.weeds = true;
      n++;
    }
  }
  return n;
}
