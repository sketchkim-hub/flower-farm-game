// 일꾼 명단 · 수확 일꾼 여러 명 · 레벨과 수레 용량
// 옛 저장에는 harvest2~4, workerLevels 가 없다. 추가 수확 일꾼은 고용되지 않은 채로, 레벨은 1로 이어진다.

export const HARVEST_WORKER_IDS = ['harvest', 'harvest2', 'harvest3', 'harvest4'];
export const WORKER_IDS = ['water', 'weed', 'plant', ...HARVEST_WORKER_IDS, 'fert', 'tonic', 'pest', 'repair'];
export const WORKER_LEVEL_MAX = 3;
// 레벨 1→2, 2→3 비용 (현실 난이도 기준, 원)
export const WORKER_UPGRADE_BASE = [0, 0, 400000, 900000];
// 수확 일꾼 수레 용량 배수: 1배 → 1.5배 → 2배
export const HARVEST_CART_MULT = [1, 1, 1.5, 2];
// 그 외 일꾼 일 속도 배수
export const WORKER_SPEED_MULT = [1, 1, 1.15, 1.3];
export const HARVEST_CART_SCALE = [1, 1, 1.18, 1.36];

export const WORKER_NAMES = {
  water: '철수', weed: '영희', plant: '예린', harvest: '민수', harvest2: '수진', harvest3: '준호', harvest4: '하은',
  tonic: '지수', fert: '보람', pest: '하늘', repair: '대성',
};

export const HARVEST_APRON = {
  harvest: '#B5523F', harvest2: '#C45C8A', harvest3: '#8B4A3A', harvest4: '#D4763A',
};

export function isHarvestWorker(id) {
  return HARVEST_WORKER_IDS.includes(id);
}

export function workerJob(id) {
  return isHarvestWorker(id) ? 'harvest' : id;
}

export function clampWorkerLevel(level) {
  const n = Number(level);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(WORKER_LEVEL_MAX, Math.floor(n));
}

export function harvestCartMult(level) {
  return HARVEST_CART_MULT[clampWorkerLevel(level)];
}

export function harvestCarryCap(modeCap, level) {
  const base = Math.max(0, modeCap | 0);
  return Math.max(1, Math.round(base * harvestCartMult(level)));
}

export function workerSpeedMult(level) {
  return WORKER_SPEED_MULT[clampWorkerLevel(level)];
}

export function harvestCartScale(level) {
  return HARVEST_CART_SCALE[clampWorkerLevel(level)];
}

export function workerUpgradeCost(level, wageScale = 1) {
  const cur = clampWorkerLevel(level);
  if (cur >= WORKER_LEVEL_MAX) return 0;
  const base = WORKER_UPGRADE_BASE[cur + 1] || 0;
  const scale = Number.isFinite(wageScale) ? wageScale : 1;
  return Math.max(1000, Math.round((base * scale) / 1000) * 1000);
}

export function migrateHarvestWorkers(workers) {
  const src = workers && typeof workers === 'object' && !Array.isArray(workers) ? { ...workers } : {};
  for (const id of HARVEST_WORKER_IDS) src[id] = !!src[id];
  src.plant = !!src.plant;   // 파종 일꾼이 없던 옛 저장은 고용되지 않은 채로 이어짐
  return src;
}

export function migrateWorkerLevels(levels) {
  const src = levels && typeof levels === 'object' && !Array.isArray(levels) ? levels : {};
  const out = {};
  for (const id of WORKER_IDS) out[id] = clampWorkerLevel(src[id]);
  return out;
}

export function hiredHarvestIds(workers) {
  const src = workers && typeof workers === 'object' ? workers : {};
  return HARVEST_WORKER_IDS.filter((id) => src[id]);
}

// 가장 가까운, 다른 일꾼이 맡지 않은 칸
export function pickNearestPlot(plots, pos, claimed, canUse, locked = () => false) {
  let best = null, bd = Infinity;
  const x = pos && Number.isFinite(pos.x) ? pos.x : 0;
  const z = pos && Number.isFinite(pos.z) ? pos.z : 0;
  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (!p || (claimed && claimed.has(i)) || locked(p) || !canUse(p, i)) continue;
    const d = Math.hypot((p.x || 0) - x, (p.z || 0) - z);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// 수확 일꾼 여러 명이 한 프레임에 목표를 고를 때, 같은 칸을 두 번 맡기지 않는다
export function assignHarvestTargets(workers, plots, claimed, canUse, locked = () => false) {
  const taken = claimed instanceof Set ? claimed : new Set(claimed || []);
  const assigned = [];
  for (const w of workers) {
    const index = pickNearestPlot(plots, w.pos || w, taken, canUse, locked);
    if (index === null) {
      assigned.push({ id: w.id, index: null });
      continue;
    }
    taken.add(index);
    assigned.push({ id: w.id, index });
  }
  return assigned;
}
