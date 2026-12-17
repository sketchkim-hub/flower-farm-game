// 영양제 · 비료 · 농약 숙련: 한 번에 덮는 밭 면적
// 단계(저장값) 0 = 1×1, 1 = 1×2, 2 = 2×2, 3 = 3×3
// 직접 사용할 때 아이템 1개가 그 면적의 적용 가능한 칸을 모두 덮음 (careApplyPlan)

export function careShape(level) {
  const shapes = [
    { cols: 1, rows: 1 },
    { cols: 1, rows: 2 },
    { cols: 2, rows: 2 },
    { cols: 3, rows: 3 },
  ];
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

function bestWindow(level, map, side) {
  const lv = Math.max(0, Math.min(3, level | 0));
  const has = (u, v) => map.has(`${u},${v}`);
  const score = (cells) => cells.reduce((n, [u, v]) => n + (has(u, v) ? 1 : 0), 0);
  let candidates;
  if (lv <= 0) candidates = [[[0, 0]]];
  else if (lv === 1) candidates = [[[0, 0], [1, 0]], [[0, 0], [-1, 0]]];
  else if (lv === 2) {
    candidates = [];
    for (const s of [1, -1]) {
      for (const du of [0, -1]) candidates.push([[du, 0], [du + 1, 0], [du, s], [du + 1, s]]);
    }
  } else {
    const cells = [];
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) cells.push([u, v]);
    candidates = [cells];
  }
  const prefer = side > 0 ? 1 : side < 0 ? -1 : 0;
  const sideOf = (cells) => {
    const hit = cells.find((c) => c[1] !== 0);
    return hit ? Math.sign(hit[1]) : 0;
  };
  candidates.sort((a, b) => {
    const ds = score(b) - score(a);
    if (ds) return ds;
    if (prefer) {
      const pa = sideOf(a) === prefer || sideOf(a) === 0 ? 0 : 1;
      const pb = sideOf(b) === prefer || sideOf(b) === 0 ? 0 : 1;
      if (pa !== pb) return pa - pb;
    }
    const back = (cells) => (cells.some((c) => c[0] < 0) ? 1 : 0);
    const db = back(a) - back(b);
    if (db) return db;
    return sideOf(b) - sideOf(a);
  });
  return candidates[0];
}

// 조준한 칸을 기준으로, 바라보는 방향의 직사각형(3×3은 조준 칸이 한가운데)에 들어오는 밭 인덱스
export function careFootprint(plots, originIndex, yaw, level, player = null) {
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
  let side = 0;
  if (player && careShape(level).cols === 2) {
    const dot = (player.x - origin.x) * basis.rx + (player.z - origin.z) * basis.rz;
    // 칸 한가운데에 서 있으면 흔들리지 않게, 분명히 한쪽으로 치우쳤을 때만 2×2의 옆을 바꿈
    side = dot > 0.2 ? 1 : dot < -0.2 ? -1 : 1;
  }
  const cells = bestWindow(level, map, side);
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
