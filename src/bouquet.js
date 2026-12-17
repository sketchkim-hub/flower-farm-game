// 꽃다발 조합 · 일괄 만들기 계산 (가방 상태를 바꾸지 않음)
//
// 한 다발 = 서로 다른 꽃 3종 × perKind속 (게임에서는 1속).
// 고르는 순서는 '꽃다발 만들기' 한 번과 같다.
//   1. 기준가(MARKET_REF)가 가장 높은 절엽
//   2. 기준가가 가장 높은 채움꽃·들꽃
//   3. 남은 자리는 기준가가 높은 꽃 → 남은 채움꽃 → 남은 절엽
// 같은 기준가면 품종 목록에 먼저 나온 꽃을 쓴다.
// 오늘 경매가·등급·선도는 조합을 고르지 않고, 만든 뒤 값에만 들어간다.
// 그 조합을 재료가 떨어질 때까지 반복한 다음, 남은 꽃으로 다시 고른다.
//
// 가방: 꽃다발 1개 = 운반 자리 1칸. 줄기 removed개를 빼고 꽃다발 gain개를 더한다
// (기본 3속을 빼고 1개를 더하므로 자리가 2칸 줄어든다).
// 결과가 용량을 넘으면서 지금보다 무거워지면 거기서 멈춘다.
// 이미 용량을 넘긴 가방은, 자리가 늘지 않는 만들기만 허용한다 (넘친 양을 줄이는 쪽).
// 저온 저장고 꽃은 counts에 넣지 않는다. 꺼낸 뒤에야 재료가 된다.

export function bouquetMix(counts, flowers, marketRef, perKind = 1) {
  const avail = Object.keys(flowers).filter((sp) => (counts[sp] || 0) >= perKind);
  const byVal = (a, b) => marketRef[b] - marketRef[a];
  const blooms = avail.filter((k) => flowers[k].kind === 'flower').sort(byVal);
  const fillers = avail.filter((k) => flowers[k].kind === 'filler' || flowers[k].kind === 'wild').sort(byVal);
  const foliage = avail.filter((k) => flowers[k].kind === 'foliage').sort(byVal);
  const kinds = [];
  if (foliage[0]) kinds.push(foliage[0]);
  if (fillers[0]) kinds.push(fillers[0]);
  for (const k of [...blooms, ...fillers.slice(1), ...foliage.slice(1)]) {
    if (kinds.length < 3 && !kinds.includes(k)) kinds.push(k);
  }
  if (kinds.length < 3) return null;
  const bonus = (kinds.some((k) => flowers[k].kind === 'filler' || flowers[k].kind === 'wild') ? 0.15 : 0)
    + (kinds.some((k) => flowers[k].kind === 'foliage') ? 0.15 : 0);
  return { kinds, bonus };
}

// 만들기 한 번이 가방에 들어가는지. 용량 안이거나, 지금 짐보다 무겁지 않으면 된다.
export function bouquetFits(load, cap, removed, gain = 1) {
  const next = load - removed + gain;
  return next <= cap || next <= load;
}

// 지금 재료와 가방 용량으로 만들 수 있는 꽃다발. counts는 바꾸지 않는다.
export function bouquetBatchPlan({ counts, flowers, marketRef, carried, cap, perKind = 1, gain = 1 }) {
  const left = { ...counts };
  let load = carried;
  const groups = [];
  for (let guard = 0; guard < 100000; guard++) {
    const mix = bouquetMix(left, flowers, marketRef, perKind);
    if (!mix) break;
    const removed = mix.kinds.length * perKind;
    if (!bouquetFits(load, cap, removed, gain)) break;
    for (const k of mix.kinds) left[k] -= perKind;
    load = load - removed + gain;
    const prev = groups[groups.length - 1];
    if (prev && prev.kinds.length === mix.kinds.length && prev.kinds.every((k, i) => k === mix.kinds[i])) prev.n += 1;
    else groups.push({ kinds: mix.kinds.slice(), bonus: mix.bonus, n: 1 });
  }
  return { count: groups.reduce((a, g) => a + g.n, 0), groups, load };
}
