// 파종 일꾼: 빈 밭에 지금 심을 수 있는 보유 씨앗만 심는다.
// 규칙은 플레이어가 직접 심을 때와 같다.
// - 온실: 계절과 상관없이 심을 수 있음
// - 겨울 노지: 비닐 터널이 있을 때만 심을 수 있음 (터널 안에서는 제철이 아니어도 가능)
// - 봄·여름·가을 노지: 그 계절이 제철인 꽃만
// 잠긴 밭, 서리로 언 칸, 작물·잡초·개간 전 칸은 건너뛴다. 씨앗은 자동으로 사지 않는다.

export const PLANT_WAGE_BASE = 90000;

export function plantWage(wageScale) {
  const scale = Number.isFinite(wageScale) ? wageScale : 1;
  return Math.max(1000, Math.round((PLANT_WAGE_BASE * scale) / 1000) * 1000);
}

export function plotReadyForSeed(plot, { season = 0, vinyl = false, locked = false } = {}) {
  if (!plot || locked) return false;
  if (plot.rough || !plot.tilled) return false;
  if (plot.sp || plot.wilted || plot.frozen || plot.weeds) return false;
  if (!plot.gh && (season | 0) === 3 && !vinyl) return false;
  return true;
}

export function seedFitsPlot(flower, plot, season = 0) {
  if (!flower || flower.wild) return false;
  if (!plot) return false;
  if (plot.gh) return true;
  if ((season | 0) === 3) return true; // 겨울 비닐 터널: 직접 심기와 같이 제철 제한 없음
  return Array.isArray(flower.seasons) && flower.seasons.includes(season | 0);
}

export function choosePlantSeed(plot, seeds, flowers, plantable, season = 0, preferred = null, opts = {}) {
  if (!plotReadyForSeed(plot, { season, vinyl: !!opts.vinyl, locked: !!opts.locked })) return null;
  const stock = seeds && typeof seeds === 'object' ? seeds : {};
  const keys = Array.isArray(plantable) ? plantable : [];
  const owned = keys.filter((k) => (stock[k] || 0) > 0 && seedFitsPlot(flowers[k], plot, season));
  if (!owned.length) return null;
  if (preferred && owned.includes(preferred)) return preferred;
  const seasonal = owned.filter((k) => Array.isArray(flowers[k].seasons) && flowers[k].seasons.includes(season | 0));
  const pool = seasonal.length ? seasonal : owned;
  pool.sort((a, b) => (stock[b] || 0) - (stock[a] || 0) || String(a).localeCompare(String(b)));
  return pool[0];
}

export function canPlantPlot(plot, seeds, flowers, plantable, opts = {}) {
  if (!plotReadyForSeed(plot, opts)) return false;
  return !!choosePlantSeed(plot, seeds, flowers, plantable, opts.season, opts.preferred, opts);
}

export function applyWorkerPlant(plot, seeds, flowers, plantable, opts = {}) {
  const stock = seeds && typeof seeds === 'object' ? { ...seeds } : {};
  if (!plotReadyForSeed(plot, opts)) return { ok: false, seed: null, seeds: stock };
  const key = choosePlantSeed(plot, stock, flowers, plantable, opts.season, opts.preferred, opts);
  if (!key) return { ok: false, seed: null, seeds: stock };
  stock[key] = (stock[key] || 0) - 1;
  plot.sp = key;
  plot.growth = 0;
  plot.stage = 0;
  plot.budAge = 0;
  plot.missed = 0;
  plot.fert = false;
  plot.wilted = false;
  plot.frozen = false;
  return { ok: true, seed: key, seeds: stock };
}

export function anyPlantableSeed(plots, seeds, flowers, plantable, optsForPlot) {
  return (plots || []).some((p) => canPlantPlot(p, seeds, flowers, plantable, optsForPlot ? optsForPlot(p) : {}));
}
