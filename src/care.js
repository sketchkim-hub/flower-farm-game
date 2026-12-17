// 영양제·비료(grow): 0=1×1, 1=1×2, 2=2×2, 3=3×3
// 농약(spray): 0=2×2, 1=3×2, 2=3×3, 3=4×4  (옛 플레이가 1칸으로 줄지 않게 시작이 2×2)
// cols = 좌우, rows = 앞뒤. 직접 사용할 때 아이템 1개가 그 면적을 덮음 (careApplyPlan)

const LADDERS = {
  grow: [
    { cols: 1, rows: 1 },
    { cols: 1, rows: 2 },
    { cols: 2, rows: 2 },
    { cols: 3, rows: 3 },
  ],
  spray: [
    { cols: 2, rows: 2 },
    { cols: 3, rows: 2 },
    { cols: 3, rows: 3 },
    { cols: 4, rows: 4 },
  ],
};

export function careShape(level, kind = 'grow') {
  const shapes = LADDERS[kind] || LADDERS.grow;
  const i = Math.max(0, Math.min(shapes.length - 1, level | 0));
  return shapes[i];
}

// yaw 0 = +z. 오른쪽은 위에서 봤을 때 시계 방향
export function facingBasis(yaw) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  return { fx, fz, rx: fz, rz: -fx };
}

function inferSteps(plots, originIndex) {
  const o = plots[originIndex];
  let stepX = 0;
  let stepZ = 0;
  for (let i = 0; i < plots.length; i++) {
    if (i === originIndex) continue;
    const p = plots[i];
    if (!p || p.land !== o.land) continue;
    const dx = Math.abs(p.x - o.x);
    const dz = Math.abs(p.z - o.z);
    if (dz < 0.45 && dx > 0.5 && dx < 4.2 && (!stepX || dx < stepX - 0.05)) stepX = dx;
    if (dx < 0.45 && dz > 0.5 && dz < 4.2 && (!stepZ || dz < stepZ - 0.05)) stepZ = dz;
  }
  return { stepX: stepX || 1.3, stepZ: stepZ || 1.3 };
}

function windowCells(shape, u0, v0) {
  const cells = [];
  for (let du = 0; du < shape.rows; du++) {
    for (let dv = 0; dv < shape.cols; dv++) cells.push([u0 + du, v0 + dv]);
  }
  return cells;
}

// 조준 칸(0,0)을 포함한 직사각형 중, 실제 밭이 가장 많은 것을 고름 (밭 끝이면 안으로 붙음).
// 같으면 조준 칸이 가운데에 가까운 창, 그다음 앞쪽이 더 긴 창.
function bestWindow(shape, map, side) {
  const has = (u, v) => map.has(`${u},${v}`);
  const score = (cells) => cells.reduce((n, [u, v]) => n + (has(u, v) ? 1 : 0), 0);
  const candidates = [];
  for (let u0 = 1 - shape.rows; u0 <= 0; u0++) {
    for (let v0 = 1 - shape.cols; v0 <= 0; v0++) candidates.push(windowCells(shape, u0, v0));
  }
  const centerDist = (cells) => {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [u, v] of cells) {
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    return Math.abs((minU + maxU) / 2) + Math.abs((minV + maxV) / 2);
  };
  const ahead = (cells) => cells.reduce((n, [u]) => n + (u > 0 ? 1 : u < 0 ? -1 : 0), 0);
  const rightness = (cells) => cells.reduce((n, [, v]) => n + (v > 0 ? 1 : v < 0 ? -1 : 0), 0);
  candidates.sort((a, b) => {
    const ds = score(b) - score(a);
    if (ds) return ds;
    const dc = centerDist(a) - centerDist(b);
    if (dc) return dc;
    const df = ahead(b) - ahead(a);
    if (df) return df;
    return (side < 0 ? -1 : 1) * (rightness(b) - rightness(a));
  });
  return candidates[0];
}

// 조준한 칸을 포함한 직사각형. 짝수 변(2×2, 4×4)은 가운데에 가장 가깝게 두고, 밭 끝이면 안으로 당긴다.
export function careFootprint(plots, originIndex, yaw, level, player = null, kind = 'grow') {
  const shape = careShape(level, kind);
  const origin = plots[originIndex];
  if (!origin) return [];
  const basis = facingBasis(yaw);
  const { stepX, stepZ } = inferSteps(plots, originIndex);
  const stepF = Math.abs(basis.fx) >= Math.abs(basis.fz) ? stepX : stepZ;
  const stepR = Math.abs(basis.rx) >= Math.abs(basis.rz) ? stepX : stepZ;
  const map = new Map();
  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (!p || p.land !== origin.land) continue;
    const dx = p.x - origin.x;
    const dz = p.z - origin.z;
    const u = (dx * basis.fx + dz * basis.fz) / stepF;
    const v = (dx * basis.rx + dz * basis.rz) / stepR;
    const su = Math.round(u);
    const sv = Math.round(v);
    if (Math.abs(u - su) > 0.35 || Math.abs(v - sv) > 0.35) continue;
    const key = `${su},${sv}`;
    const err = Math.abs(u - su) + Math.abs(v - sv);
    const prev = map.get(key);
    if (!prev || err < prev.err) map.set(key, { i, err });
  }
  let side = 1;
  if (player && shape.cols % 2 === 0) {
    const dot = (player.x - origin.x) * basis.rx + (player.z - origin.z) * basis.rz;
    // 칸 한가운데에 서 있으면 흔들리지 않게, 분명히 한쪽으로 치우쳤을 때만 짝수 폭의 옆을 바꿈
    side = dot < -0.2 ? -1 : 1;
  }
  const cells = bestWindow(shape, map, side);
  const idxs = [];
  for (const [u, v] of cells) {
    const hit = map.get(`${u},${v}`);
    if (hit && !idxs.includes(hit.i)) idxs.push(hit.i);
  }
  idxs.sort((a, b) => {
    if (a === originIndex) return -1;
    if (b === originIndex) return 1;
    const da = Math.hypot(plots[a].x - origin.x, plots[a].z - origin.z);
    const db = Math.hypot(plots[b].x - origin.x, plots[b].z - origin.z);
    return da - db;
  });
  return idxs;
}

// 아이템 1개로 면적 안의 적용 가능한 칸을 모두 덮음. 줄 칸이 없거나 재고가 없으면 소모하지 않음
export function careApplyPlan(footprint, eligible, stock) {
  const ok = eligible instanceof Set ? eligible : new Set(eligible);
  const apply = footprint.filter((i) => ok.has(i));
  if (!(stock > 0) || apply.length === 0) return { apply: [], cost: 0 };
  return { apply, cost: 1 };
}
