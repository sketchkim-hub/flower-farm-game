import { lang } from './i18n/index.js';
// 경제 시스템: 양재 화훼공판장(aT) 경매 시세를 본뜬 가격 모델
//
// 가격(원/속, 특 등급) = 기준가 × 월별 계절지수 × 행사 수요 × 일일 변동(AR(1)) × 출하량 압력
//
// 기준가와 계절지수는 aT 화훼유통정보 보도·공개 자료의 경향(겨울 난방비로 인한 고가, 2월 졸업·5월 어버이날 특수,
// 7~8월 비수기, 가을 국화 수요)을 반영한 '추정치'입니다. public/data/yangjae_prices.json 이 있으면
// (scripts/at_prices.py 로 공공데이터포털 '한국농수산식품유통공사_화훼 경매 시세' CSV 에서 생성)
// 그 실측 월평균으로 기준가와 계절지수를 덮어씁니다.

export const GRADES = {
  3: { name: '특', mult: 1.0 },
  2: { name: '상', mult: 0.72 },
  1: { name: '보', mult: 0.45 },
};
export const STEMS_PER_BUNDLE = 10; // 1속 = 10송이 (절화 표준 출하 단위)

// 기준 경매가 (원/속, 특 등급) — 추정치
export const MARKET_REF = {
  rose: 11000,
  tulip: 7000,
  sunflower: 6000,
  lily: 14000,
  chrysanthemum: 6500,
  gerbera: 4500,
  carnation: 8000,
  lisianthus: 12000,
  gypsophila: 9000,
  eucalyptus: 6000,
  // 들꽃: 공판장 경매 품목은 아니고 꽃집·카페 직거래 기준 (추정)
  violet: 3000, dandelion: 2500, pink: 3500, fleabane: 2500, guJeolCho: 4000, aster: 3500, reed: 2500, silvergrass: 3000,
};

// 월별 계절지수 (1월 … 12월)
export let SEASONAL = {
  rose:          [1.30, 1.65, 1.15, 1.00, 1.30, 0.85, 0.70, 0.72, 0.85, 0.95, 1.00, 1.25],
  tulip:         [1.25, 1.35, 1.10, 0.90, 0.95, 1.30, 1.40, 1.40, 1.30, 1.20, 1.15, 1.20],
  sunflower:     [1.45, 1.50, 1.30, 1.10, 0.95, 0.80, 0.75, 0.80, 0.95, 1.10, 1.25, 1.40],
  lily:          [1.25, 1.30, 1.05, 0.95, 1.05, 0.90, 0.80, 0.85, 1.20, 1.05, 1.00, 1.25],
  chrysanthemum: [1.20, 1.20, 1.05, 1.00, 1.00, 0.95, 0.90, 0.95, 1.15, 1.00, 0.95, 1.10],
  gerbera:       [1.25, 1.45, 1.10, 0.95, 1.15, 0.85, 0.75, 0.75, 0.90, 1.00, 1.00, 1.20],
  carnation:     [1.05, 1.15, 1.00, 1.20, 1.70, 0.80, 0.70, 0.70, 0.85, 0.95, 0.95, 1.10],
  lisianthus:    [1.30, 1.25, 1.05, 1.00, 1.05, 0.90, 0.85, 0.85, 1.00, 1.00, 1.05, 1.20],
  gypsophila:    [1.20, 1.35, 1.05, 0.95, 1.15, 0.85, 0.80, 0.85, 0.95, 1.00, 1.05, 1.20],
  eucalyptus:    [1.15, 1.20, 1.00, 0.95, 1.00, 0.95, 0.90, 0.90, 0.95, 1.00, 1.05, 1.20],
  violet:    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  dandelion: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  pink:      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  fleabane:  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  guJeolCho: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  aster:     [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  reed:        [1.1, 1.0, 1, 1, 1, 1, 1, 1, 1, 1.0, 1.05, 1.2],
  silvergrass: [1.1, 1.0, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.1, 1.2],
};

// 꽃 소비 행사 (월, 시작일, 끝일, 품목별 수요 배수)
export const EVENTS = [
  { name: '졸업·입학 시즌', m: 2, from: 1, to: 25, boost: { rose: 1.25, gerbera: 1.25, tulip: 1.15, sunflower: 1.15, gypsophila: 1.3 } },
  { name: '발렌타인데이', m: 2, from: 8, to: 14, boost: { rose: 1.2 } },
  { name: '화이트데이', m: 3, from: 8, to: 14, boost: { rose: 1.1, tulip: 1.1 } },
  { name: '어버이날·스승의날', m: 5, from: 1, to: 15, boost: { carnation: 1.6, rose: 1.25, gerbera: 1.2, lily: 1.1, gypsophila: 1.15 } },
  { name: '추석', m: 9, from: 15, to: 30, boost: { lily: 1.25, chrysanthemum: 1.25 } },
  { name: '결혼 성수기', m: 10, from: 1, to: 31, boost: { lisianthus: 1.2, gypsophila: 1.1 } },
  { name: '국화 축제', m: 10, from: 15, to: 31, boost: { chrysanthemum: 1.15 } },
  { name: '크리스마스·연말', m: 12, from: 10, to: 31, boost: { rose: 1.2, lily: 1.2, eucalyptus: 1.25 } },
];

// 게임 날짜 → 달력 날짜. 계절 7일 = 실제 3개월 (게임 하루 ≈ 13일)
export function calendar(day) {
  const s = Math.floor(day / 7) % 4;
  const startMonth = [3, 6, 9, 12][s];
  const f = ((day % 7) / 7) * 3;
  const m = ((startMonth - 1 + Math.floor(f)) % 12) + 1;
  const d = Math.floor((f % 1) * 30) + 1;
  return { m, d };
}

export function activeEvents(day) {
  const { m, d } = calendar(day);
  return EVENTS.filter((e) => e.m === m && d >= e.from && d <= e.to);
}

function gauss() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

// 하루치 시세 계산 (출하 압력 제외)
function dayPrice(sp, day, noise) {
  const { m } = calendar(day);
  let p = MARKET_REF[sp] * SEASONAL[sp][m - 1];
  for (const e of activeEvents(day)) p *= e.boost[sp] || 1;
  return p * Math.exp(noise);
}

// 시장 상태: 품목별 { noise, next, hist[], sold }
export function initMarket(keys, day) {
  const mk = {};
  for (const k of keys) {
    let n = 0;
    const hist = [];
    for (let t = day - 13; t <= day; t++) {
      n = 0.6 * n + 0.08 * gauss();
      hist.push(Math.round(dayPrice(k, Math.max(0, t), n)));
    }
    mk[k] = { noise: n, next: 0.6 * n + 0.08 * gauss(), hist, sold: 0 };
  }
  return mk;
}

// 예전 저장에 없는 품목(새로 추가된 꽃·들풀)의 시세를 채움 — 없으면 시장 창이 열리지 않음
export function ensureMarket(mk, keys, day) {
  const missing = keys.filter((k) => !mk[k] || !Array.isArray(mk[k].hist));
  if (missing.length) Object.assign(mk, initMarket(missing, day));
  return missing;
}

// 다음 날로: 미리 뽑아 둔 next 가 오늘의 변동이 됨 (그래서 '내일 시세 예측'이 실제로 맞음)
export function advanceMarket(mk, keys, day) {
  ensureMarket(mk, keys, day - 1);
  for (const k of keys) {
    const s = mk[k];
    s.noise = s.next;
    s.next = 0.6 * s.noise + 0.08 * gauss();
    s.sold = 0;
    s.hist.push(Math.round(dayPrice(k, day, s.noise)));
    if (s.hist.length > 14) s.hist.shift();
  }
}

// 오늘 시세 (원/속, 특) — 오늘 내가 판 물량만큼 값이 내려감 (1속당 -1.2%, 최대 -40%)
export function bundlePrice(mk, sp, day) {
  if (!mk[sp]) ensureMarket(mk, [sp], day);
  const s = mk[sp];
  const base = dayPrice(sp, day, s.noise);
  const pressure = Math.max(0.6, 1 - 0.004 * s.sold);   // sold: 오늘 내가 판 속 수
  return Math.round(base * pressure);
}

export function forecastPrice(mk, sp, day) {
  if (!mk[sp]) ensureMarket(mk, [sp], day);
  return Math.round(dayPrice(sp, day + 1, mk[sp].next));
}

export function change(mk, sp) {
  if (!mk[sp]) return 0;
  const h = mk[sp].hist;
  if (h.length < 2) return 0;
  return (h[h.length - 1] - h[h.length - 2]) / h[h.length - 2];
}

// 실측 데이터 (있을 때만)
export async function loadRealPrices() {
  if (typeof __CRAZYGAMES__ !== 'undefined' && __CRAZYGAMES__) return null;   // CrazyGames 판: 묶지 않는 선택 파일이라 요청하지 않음 (404 콘솔 오류 방지)
  try {
    const r = await fetch('./data/yangjae_prices.json');
    if (!r.ok) return null;
    const d = await r.json();
    for (const [sp, v] of Object.entries(d.items || {})) {
      if (!MARKET_REF[sp] || !Array.isArray(v.monthly) || v.monthly.length !== 12) continue;
      const avg = v.monthly.reduce((a, b) => a + b, 0) / 12;
      MARKET_REF[sp] = Math.round(avg);
      SEASONAL[sp] = v.monthly.map((x) => +(x / avg).toFixed(3));
    }
    return d;
  } catch {
    return null;
  }
}

// 10만원 이상은 '만원' 단위로 (예: 1,800만원, 823만 4,500원)
export const won = (n) => {
  n = Math.round(n);
  const a = Math.abs(n);
  if (lang !== 'ko') return `${n < 0 ? '-' : ''}₩${a.toLocaleString('en-US')}`;
  if (a < 100000) return `${n.toLocaleString('ko-KR')}원`;   // i18n-ignore
  const man = Math.floor(a / 10000), rest = a % 10000;
  return `${n < 0 ? '-' : ''}${man.toLocaleString('ko-KR')}만${rest ? ` ${rest.toLocaleString('ko-KR')}` : ''}원`;   // i18n-ignore
};

// SVG 스파크라인
export function sparkline(values, w = 120, h = 32, color = '#5e8c61') {
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 3 - ((v - min) / span) * (h - 6)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <path d="${d}L${last[0]},${h}L2,${h}Z" fill="${color}" fill-opacity=".12"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${color}"/></svg>`;
}
