// 방제 일꾼: 병충해 칸을 먼저 치료하고, 이어서 예방이 없는 작물에 농약을 뿌린다.
// 직접 뿌릴 때의 농약 숙련(면적)은 적용하지 않는다. 일꾼은 항상 칸 1개 = 농약 1병.
// 예방은 플레이어 살포와 같다. sprayDay 부터 그날 포함 3일 (메뚜기·병충해).

export const PEST_WAGE_BASE = 90000; // 비료·영양제 일꾼과 같은 기본 일당
export const PEST_WALK_SPEED = 3.2; // 다른 밭 일꾼과 같은 걸음 속도
export const PEST_WORK_SECONDS = 0.9; // 한 칸을 뿌리는 시간 (기분 배율 전)
export const PEST_COST_PER_PLOT = 1;
export const SPRAY_PROTECT_DAYS = 3;

// wage$ (main.js) 와 같은 반올림. 난이도 배율만 받는다.
export function pestWage(wageScale) {
  return Math.max(1000, Math.round((PEST_WAGE_BASE * wageScale) / 1000) * 1000);
}

export function pestProtected(plot, day) {
  if (!plot || plot.sprayDay === undefined || plot.sprayDay === null) return false;
  return day - plot.sprayDay <= SPRAY_PROTECT_DAYS - 1;
}

// 'cure' = 병충해 치료, 'prevent' = 예방 살포, null = 대상 아님
// risk 가 꺼져 있으면(쉬움) 예방은 하지 않고 이미 생긴 병충해만 고친다.
export function pestRole(plot, day, { risk = true } = {}) {
  if (!plot || !plot.sp || plot.wilted) return null;
  if (plot.sick > 0) return 'cure';
  if (risk && !pestProtected(plot, day)) return 'prevent';
  return null;
}

// 치료(아픈 정도가 큰 칸) → 예방(가까운 칸). 재고가 없고 할 일이 있으면 멈춘다.
export function pickPestTarget(plots, pos, claimed, day, stock, opts = {}) {
  const locked = opts.locked || (() => false);
  const open = [];
  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (!p || (claimed && claimed.has(i)) || locked(p)) continue;
    const role = pestRole(p, day, opts);
    if (!role) continue;
    open.push({
      i,
      role,
      sick: role === 'cure' ? p.sick | 0 : 0,
      d: Math.hypot((p.x || 0) - pos.x, (p.z || 0) - pos.z),
    });
  }
  if (!open.length) return { index: null, role: null, stop: null };
  if (!(stock > 0)) return { index: null, role: null, stop: 'no-pesticide' };
  open.sort((a, b) => b.sick - a.sick || a.d - b.d || a.i - b.i);
  return { index: open[0].i, role: open[0].role, stop: null };
}

// 고른 칸 하나에만 뿌린다. 옆 칸은 건드리지 않고 농약 1병만 쓴다.
export function applyWorkerSpray(plot, day, stock, opts = {}) {
  const have = stock > 0 ? stock : 0;
  if (!pestRole(plot, day, opts) || !(stock > 0)) return { ok: false, cost: 0, stock: have, cured: false };
  const cured = plot.sick > 0;
  plot.sick = 0;
  plot.sprayDay = day;
  return { ok: true, cost: PEST_COST_PER_PLOT, stock: stock - PEST_COST_PER_PLOT, cured };
}

// 옛 저장에는 pest 키가 없다. 고용되지 않은 것으로 두고 다른 일꾼은 그대로 둔다.
export function migrateWorkers(workers) {
  const src = workers && typeof workers === 'object' && !Array.isArray(workers) ? workers : {};
  return { ...src, pest: !!src.pest };
}
