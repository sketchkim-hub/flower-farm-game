// 꽃길 스마트팜: 최종 스킬, 6단계 퀘스트, 환경·아쿠아포닉스 시뮬레이션, 저장 병합
// 순수 로직만 두고 Three.js·DOM 은 smartfarmWorld.js / main.js 가 맡음

export const SMARTFARM_SKILL = {
  id: 'smartfarm',
  name: '스마트팜 제작',
  icon: '🏭',
  sp: 3,
  level: 10,
  greenhouseSkill: 2,
};

export const PRICE_BY_MODE = { easy: 0.15, normal: 0.5, hard: 1 };

export const STAGES = [
  { id: 1, name: '설계·부지 공사', icon: '📐', cost: 30000000, days: 2, desc: '야외에 스마트팜 온실을 세우고 내부 골조와 기본 환경 제어실을 엽니다' },
  { id: 2, name: '수경재배 존 설치', icon: '🥬', cost: 60000000, days: 2, desc: '베드·양액 탱크·LED를 설치하고 흙 없이 작물을 키웁니다' },
  { id: 3, name: '환경 제어실 고도화', icon: '📟', cost: 40000000, days: 2, desc: 'EC·pH 센서와 자동 조절을 달고 증상으로 원인을 찾습니다' },
  { id: 4, name: '물고기 동시 양식 존', icon: '🐟', cost: 80000000, days: 3, desc: '열대어와 철갑상어 수조, 여과·순환 배관으로 아쿠아포닉스를 엽니다' },
  { id: 5, name: '문화공간', icon: '☕', cost: 50000000, days: 2, desc: '꽃·허브 전시, 힐링 카페, 포토존을 열고 방문객을 맞습니다' },
  { id: 6, name: '샵 공간과 개장식', icon: '🛍️', cost: 40000000, days: 2, desc: '직판 샵을 열고 꽃길 스마트팜을 개장합니다' },
];

export const TOTAL_REAL_COST = STAGES.reduce((a, s) => a + s.cost, 0); // 3억

export const CLIMATE_RANGE = {
  temp: { min: 20, max: 26, unit: '℃', label: '온도' },
  humidity: { min: 55, max: 75, unit: '%', label: '습도' },
  ec: { min: 1.2, max: 2.0, unit: 'mS/cm', label: 'EC' },
  ph: { min: 5.8, max: 6.5, unit: '', label: 'pH' },
};

export const WATER_RANGE = {
  ammonia: { min: 0, max: 0.5, unit: 'mg/L', label: '암모니아' },
  nitrite: { min: 0, max: 0.5, unit: 'mg/L', label: '아질산' },
  nitrate: { min: 5, max: 40, unit: 'mg/L', label: '질산염' },
  oxygen: { min: 5, max: 10, unit: 'mg/L', label: '산소' },
  waterTemp: { min: 22, max: 28, unit: '℃', label: '수온' },
};

export const HYDRO_CROPS = {
  lettuce: { name: '상추', icon: '🥬', days: 3, sell: 12000 },
  basil: { name: '바질', icon: '🌿', days: 4, sell: 15000 },
  strawberry: { name: '딸기', icon: '🍓', days: 5, sell: 22000 },
  herb: { name: '허브', icon: '🌱', days: 3, sell: 14000 },
};

export const DIAGNOSIS_CARDS = [
  { id: 'burn', symptom: '잎 끝이 탔어요', answer: 'ecHigh', hint: '양분이 너무 진하면 잎 끝이 탑니다', needStage: 2 },
  { id: 'wilt', symptom: '잎이 축 처졌어요', answer: 'tempHigh', hint: '온도가 높으면 잎이 처집니다', needStage: 2 },
  { id: 'dry', symptom: '잎이 바삭하고 말려요', answer: 'humidLow', hint: '습도가 낮으면 잎이 마릅니다', needStage: 2 },
  { id: 'yellow', symptom: '잎이 노래졌어요', answer: 'phOff', hint: 'pH가 범위를 벗어나면 양분을 못 먹습니다', needStage: 3 },
  { id: 'pale', symptom: '새잎이 연하고 힘이 없어요', answer: 'ecLow', hint: 'EC가 낮으면 양분이 모자랍니다', needStage: 3 },
  { id: 'gasp', symptom: '물고기가 수면으로 올라와요', answer: 'oxygenLow', hint: '산소가 부족하면 물고기가 숨을 헐떡입니다', needStage: 3 },
  { id: 'cloudy', symptom: '수조 물이 뿌옇게 흐려요', answer: 'overfeed', hint: '먹이를 너무 주면 물이 흐려지고 암모니아가 올라갑니다', needStage: 3 },
];

export const DIAGNOSIS_CHOICES = [
  { id: 'ecHigh', label: 'EC(양분 농도)가 높음' },
  { id: 'ecLow', label: 'EC가 낮음' },
  { id: 'phOff', label: 'pH가 적정 범위를 벗어남' },
  { id: 'tempHigh', label: '온도가 너무 높음' },
  { id: 'humidLow', label: '습도가 너무 낮음' },
  { id: 'oxygenLow', label: '수조 산소가 부족함' },
  { id: 'overfeed', label: '먹이를 너무 많이 줌' },
];

export const ENCYCLOPEDIA = [
  { id: 'hydro', title: '수경재배', body: '흙 없이 물과 양액으로 뿌리에 산소·양분·물을 동시에 줍니다. 스마트팜에서는 베드와 LED로 계절과 상관없이 잎채소·허브를 키웁니다.' },
  { id: 'ecph', title: '양액 EC·pH', body: 'EC는 물에 녹은 양분의 농도, pH는 산도입니다. 둘 다 작물이 좋아하는 띠 안에 있어야 잎이 타고 노래지는 일을 줄일 수 있습니다.' },
  { id: 'climate', title: '온습도', body: '온도와 습도가 높거나 낮으면 잎이 처지거나 마릅니다. 환경 제어실에서 목표값을 정하고, 자동 제어가 있으면 범위 안으로 천천히 되돌립니다.' },
  { id: 'aqua', title: '아쿠아포닉스', body: '물고기 먹이 → 배설물(암모니아) → 미생물이 아질산을 거쳐 질산염으로 바꿈 → 식물이 질산염을 흡수 → 깨끗해진 물이 수조로 돌아갑니다. 제천 아열대스마트팜처럼 열대어가 볼거리이고, 보령 개화허브랜드처럼 철갑상어를 함께 둡니다.' },
  { id: 'cost', title: '비용과 전문성', body: '스마트팜은 유리온실보다 훨씬 큰 투자와 매일의 환경 기록이 필요합니다. 단계마다 공사비와 안정 운영·진단 조건이 함께 붙습니다.' },
  { id: 'visit', title: '문화공간과 직판', body: '꽃·허브 전시, 힐링 카페, 포토존이 있으면 방문객이 머물고, 샵에서 꽃·허브·허브차·미니 수경키트를 바로 팝니다. 후반 보상 수준으로 맞춰 두었습니다.' },
  { id: 'real', title: '실제 스마트팜', body: '실제 스마트팜은 큰 투자와 교육이 필요합니다. 공개된 교육·체험 프로그램이 있는 곳이 있으며, 데이터로 온도·습도·EC·pH를 관리하는 것이 기본입니다.' },
];

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const int = (v, d) => Math.floor(num(v, d));

export function priceFactor(mode) {
  return PRICE_BY_MODE[mode] ?? 1;
}

export function scaledCost(base, mode) {
  const f = priceFactor(mode);
  return base ? Math.max(10000, Math.round((base * f) / 10000) * 10000) : 0;
}

export function stageCost(stageId, mode) {
  const st = STAGES.find((s) => s.id === stageId);
  return st ? scaledCost(st.cost, mode) : 0;
}

export function totalCost(mode) {
  return STAGES.reduce((a, s) => a + stageCost(s.id, mode), 0);
}

export function operatingCost(sf, mode) {
  if (!sf || sf.stage < 1) return 0;
  const raw = 80000 + sf.stage * 35000;
  return scaledCost(raw, mode);
}

function emptyBeds() {
  return Array.from({ length: 6 }, () => ({ crop: null, growth: 0, ready: false }));
}

function emptyEnv() {
  return {
    temp: 23, humidity: 64, ec: 1.6, ph: 6.2,
    targetTemp: 23, targetHumidity: 65, targetEc: 1.6, targetPh: 6.2,
    ledHours: 14, ledColor: 'grow',
  };
}

function emptyAqua() {
  return {
    tropical: 8, sturgeon: 2, feed: 2,
    ammonia: 0.2, nitrite: 0.15, nitrate: 12, oxygen: 7.2, waterTemp: 25,
  };
}

export function emptySmartfarm() {
  return {
    learned: false,
    stage: 0,
    constructing: 0,
    constructLeft: 0,
    inside: false,
    outdoorPos: null,
    indoorPos: null,
    env: emptyEnv(),
    aqua: emptyAqua(),
    autoLevel: 0,
    climateDays: 0,
    waterDays: 0,
    diagnosed: [],
    encyclopedia: [],
    expertise: 0,
    beds: emptyBeds(),
    stock: { lettuce: 0, basil: 0, strawberry: 0, herb: 0, tea: 0, kit: 0 },
    visitors: 0,
    satisfaction: 50,
    harvestOrderDone: false,
    opened: false,
    title: '',
    tutorials: {},
    lastIncome: 0,
    lastCost: 0,
    pendingCard: null,
    cycleNote: '',
  };
}

function mergeObj(base, raw) {
  if (!raw || typeof raw !== 'object') return { ...base };
  const out = { ...base };
  for (const k of Object.keys(base)) {
    if (raw[k] === undefined) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = mergeObj(base[k], raw[k]);
    else out[k] = raw[k];
  }
  return out;
}

export function normalizeSmartfarm(raw) {
  const base = emptySmartfarm();
  if (!raw || typeof raw !== 'object') return base;
  const sf = mergeObj(base, raw);
  sf.learned = !!sf.learned;
  sf.stage = clamp(int(sf.stage, 0), 0, 6);
  sf.constructing = clamp(int(sf.constructing, 0), 0, 6);
  sf.constructLeft = Math.max(0, int(sf.constructLeft, 0));
  sf.inside = !!sf.inside && sf.stage >= 1;
  sf.autoLevel = clamp(int(sf.autoLevel, 0), 0, 3);
  sf.climateDays = Math.max(0, int(sf.climateDays, 0));
  sf.waterDays = Math.max(0, int(sf.waterDays, 0));
  sf.expertise = Math.max(0, int(sf.expertise, 0));
  sf.diagnosed = Array.isArray(sf.diagnosed) ? [...new Set(sf.diagnosed.filter((id) => typeof id === 'string'))] : [];
  sf.encyclopedia = Array.isArray(sf.encyclopedia) ? [...new Set(sf.encyclopedia.filter((id) => typeof id === 'string'))] : [];
  sf.beds = Array.isArray(sf.beds) && sf.beds.length ? sf.beds.slice(0, 6).map((b) => ({
    crop: b && HYDRO_CROPS[b.crop] ? b.crop : null,
    growth: Math.max(0, num(b && b.growth, 0)),
    ready: !!(b && b.ready),
  })) : emptyBeds();
  while (sf.beds.length < 6) sf.beds.push({ crop: null, growth: 0, ready: false });
  sf.stock = mergeObj(base.stock, sf.stock);
  for (const k of Object.keys(sf.stock)) sf.stock[k] = Math.max(0, int(sf.stock[k], 0));
  sf.env = mergeObj(base.env, sf.env);
  for (const k of ['temp', 'humidity', 'ec', 'ph', 'targetTemp', 'targetHumidity', 'targetEc', 'targetPh', 'ledHours']) {
    sf.env[k] = num(sf.env[k], base.env[k]);
  }
  sf.aqua = mergeObj(base.aqua, sf.aqua);
  for (const k of Object.keys(base.aqua)) sf.aqua[k] = num(sf.aqua[k], base.aqua[k]);
  sf.tutorials = sf.tutorials && typeof sf.tutorials === 'object' ? { ...sf.tutorials } : {};
  sf.harvestOrderDone = !!sf.harvestOrderDone;
  sf.opened = !!sf.opened;
  sf.title = typeof sf.title === 'string' ? sf.title : '';
  if (Array.isArray(sf.outdoorPos) && sf.outdoorPos.length >= 3) sf.outdoorPos = sf.outdoorPos.map((n) => num(n, 0));
  else sf.outdoorPos = null;
  if (Array.isArray(sf.indoorPos) && sf.indoorPos.length >= 3) sf.indoorPos = sf.indoorPos.map((n) => num(n, 0));
  else sf.indoorPos = null;
  return sf;
}

export function skillUnlockStatus({ ownedGh2, greenhouseSkill, level, sp, learned }) {
  if (learned) return { ok: false, reason: 'learned' };
  if (!ownedGh2) return { ok: false, reason: 'gh2' };
  if ((greenhouseSkill || 0) < SMARTFARM_SKILL.greenhouseSkill) return { ok: false, reason: 'greenhouse' };
  if ((level || 0) < SMARTFARM_SKILL.level) return { ok: false, reason: 'level' };
  if ((sp || 0) < SMARTFARM_SKILL.sp) return { ok: false, reason: 'sp' };
  return { ok: true, reason: '' };
}

export function learnSkill(sf, ctx) {
  const st = skillUnlockStatus({ ...ctx, learned: sf.learned });
  if (!st.ok) return { ok: false, reason: st.reason, sf };
  sf.learned = true;
  unlockEncyclopedia(sf, 'cost');
  return { ok: true, sf, spCost: SMARTFARM_SKILL.sp };
}

export function inRange(value, range) {
  return value >= range.min && value <= range.max;
}

export function climateStable(env, stage) {
  if (!env) return false;
  const th = inRange(env.temp, CLIMATE_RANGE.temp) && inRange(env.humidity, CLIMATE_RANGE.humidity);
  if (stage < 3) return th;
  return th && inRange(env.ec, CLIMATE_RANGE.ec) && inRange(env.ph, CLIMATE_RANGE.ph);
}

export function waterStable(aqua) {
  if (!aqua) return false;
  return inRange(aqua.ammonia, WATER_RANGE.ammonia)
    && inRange(aqua.nitrite, WATER_RANGE.nitrite)
    && inRange(aqua.nitrate, WATER_RANGE.nitrate)
    && inRange(aqua.oxygen, WATER_RANGE.oxygen);
}

export function attractionCount(sf) {
  let n = 0;
  if (sf.stage >= 2) n++;
  if (sf.stage >= 4) n += 2; // 열대어 + 철갑상어
  if (sf.stage >= 5) n += 2; // 전시 + 포토존
  return n;
}

export function visitorSatisfaction(sf) {
  let s = 40;
  if (climateStable(sf.env, sf.stage)) s += 20;
  if (sf.stage >= 4 && waterStable(sf.aqua)) s += 15;
  s += Math.min(25, attractionCount(sf) * 5);
  if (sf.stage >= 5) s += 5;
  return clamp(Math.round(s), 0, 100);
}

export function expertiseNeed(stage) {
  if (stage === 2) return { kind: 'climate', days: 3, text: '온도·습도 적정 범위 3일 유지' };
  if (stage === 3) return { kind: 'diagnose', count: 3, text: '액비 EC·pH 진단 카드 3개 해결' };
  if (stage === 4) return { kind: 'water', days: 3, text: '수질(암모니아·질산염) 안정 3일' };
  if (stage === 5) return { kind: 'visit', text: '환경 안정 + 볼거리 3개 이상' };
  if (stage === 6) return { kind: 'order', text: '스마트팜 수확물 납품 주문 완료' };
  return { kind: 'none', text: '안내 튜토리얼' };
}

export function expertiseMet(sf, stage) {
  const need = expertiseNeed(stage);
  if (need.kind === 'none') return true;
  if (need.kind === 'climate') return sf.climateDays >= need.days;
  if (need.kind === 'diagnose') return sf.diagnosed.length >= need.count;
  if (need.kind === 'water') return sf.waterDays >= need.days;
  if (need.kind === 'visit') return climateStable(sf.env, sf.stage) && attractionCount(sf) >= 3 && visitorSatisfaction(sf) >= 60;
  if (need.kind === 'order') return !!sf.harvestOrderDone;
  return false;
}

export function canStartStage(sf, stage, gold, mode) {
  if (!sf.learned) return { ok: false, reason: 'skill' };
  if (sf.constructing) return { ok: false, reason: 'building' };
  if (stage !== sf.stage + 1) return { ok: false, reason: 'order' };
  if (!expertiseMet(sf, stage)) return { ok: false, reason: 'expertise' };
  const cost = stageCost(stage, mode);
  if ((gold || 0) < cost) return { ok: false, reason: 'gold', cost };
  return { ok: true, cost };
}

export function startStage(sf, stage, gold, mode) {
  const chk = canStartStage(sf, stage, gold, mode);
  if (!chk.ok) return { ...chk, sf, gold };
  const st = STAGES.find((s) => s.id === stage);
  sf.constructing = stage;
  sf.constructLeft = st.days;
  return { ok: true, sf, gold: gold - chk.cost, cost: chk.cost };
}

export function finishConstruction(sf) {
  if (!sf.constructing) return sf;
  sf.stage = sf.constructing;
  sf.constructing = 0;
  sf.constructLeft = 0;
  if (sf.stage === 1) {
    unlockEncyclopedia(sf, 'climate');
    sf.tutorials.s1 = true;
  }
  if (sf.stage === 2) {
    unlockEncyclopedia(sf, 'hydro');
    sf.tutorials.s2 = true;
    if (!sf.beds.some((b) => b.crop)) {
      sf.beds[0] = { crop: 'lettuce', growth: 0, ready: false };
      sf.beds[1] = { crop: 'basil', growth: 0, ready: false };
    }
  }
  if (sf.stage === 3) {
    unlockEncyclopedia(sf, 'ecph');
    sf.autoLevel = Math.max(sf.autoLevel, 1);
    sf.aqua.tropical = Math.max(sf.aqua.tropical, 4);
    sf.tutorials.s3 = true;
  }
  if (sf.stage === 4) {
    unlockEncyclopedia(sf, 'aqua');
    sf.aqua.tropical = 10;
    sf.aqua.sturgeon = 3;
    sf.tutorials.s4 = true;
  }
  if (sf.stage === 5) {
    unlockEncyclopedia(sf, 'visit');
    sf.tutorials.s5 = true;
  }
  if (sf.stage === 6) {
    unlockEncyclopedia(sf, 'real');
    sf.opened = true;
    sf.title = '스마트팜 농장주';
    sf.tutorials.s6 = true;
  }
  return sf;
}

export function tickConstruction(sf) {
  if (!sf.constructing) return { done: false, sf };
  sf.constructLeft = Math.max(0, sf.constructLeft - 1);
  if (sf.constructLeft <= 0) {
    finishConstruction(sf);
    return { done: true, sf, stage: sf.stage };
  }
  return { done: false, sf };
}

function drift(cur, target, outdoor, auto, span) {
  let v = cur + (outdoor - cur) * 0.18 + (Math.random() - 0.5) * span;
  if (auto) v += (target - v) * (0.35 + auto * 0.15);
  return v;
}

export function applyClimateControl(sf, patch) {
  const env = sf.env;
  if (patch.temp !== undefined) env.targetTemp = clamp(num(patch.temp, env.targetTemp), 16, 32);
  if (patch.humidity !== undefined) env.targetHumidity = clamp(num(patch.humidity, env.targetHumidity), 40, 90);
  if (patch.ec !== undefined) env.targetEc = clamp(num(patch.ec, env.targetEc), 0.6, 3);
  if (patch.ph !== undefined) env.targetPh = clamp(num(patch.ph, env.targetPh), 5, 7.5);
  if (patch.ledHours !== undefined) env.ledHours = clamp(num(patch.ledHours, env.ledHours), 8, 18);
  if (patch.ledColor) env.ledColor = patch.ledColor;
  // 수동 조작: 목표 쪽으로 한 걸음
  env.temp += (env.targetTemp - env.temp) * 0.55;
  env.humidity += (env.targetHumidity - env.humidity) * 0.55;
  if (sf.stage >= 2) {
    env.ec += (env.targetEc - env.ec) * 0.55;
    env.ph += (env.targetPh - env.ph) * 0.55;
  }
  return sf;
}

export function feedFish(sf, amount = 1) {
  const n = clamp(num(amount, 1), 0, 6);
  sf.aqua.feed = n;
  sf.aqua.ammonia += n * 0.18;
  if (n >= 4) sf.aqua.oxygen -= 0.4;
  return sf;
}

export function cycleAquaponics(sf) {
  const a = sf.aqua;
  const fish = (a.tropical || 0) + (a.sturgeon || 0) * 1.6;
  const feed = Math.max(0, a.feed);
  a.ammonia += feed * 0.12 + fish * 0.015;
  const nitrify = Math.min(a.ammonia, 0.35 + sf.autoLevel * 0.12);
  a.ammonia -= nitrify;
  a.nitrite += nitrify * 0.8;
  const toNitrate = Math.min(a.nitrite, 0.4 + sf.autoLevel * 0.1);
  a.nitrite -= toNitrate;
  a.nitrate += toNitrate * 1.1;
  const plants = sf.stage >= 2 ? sf.beds.filter((b) => b.crop).length : 0;
  const absorb = Math.min(a.nitrate, plants * 1.6 + (sf.stage >= 4 ? 2 : 0));
  a.nitrate -= absorb;
  a.oxygen += (7.4 - a.oxygen) * 0.25 - feed * 0.08 - (a.ammonia > 0.6 ? 0.3 : 0);
  a.oxygen = clamp(a.oxygen, 2, 10);
  a.waterTemp += ((sf.env.temp + 1) - a.waterTemp) * 0.3;
  a.ammonia = Math.max(0, a.ammonia);
  a.nitrite = Math.max(0, a.nitrite);
  a.nitrate = Math.max(0, a.nitrate);
  const blocked = a.ammonia > WATER_RANGE.ammonia.max ? '암모니아'
    : a.nitrite > WATER_RANGE.nitrite.max ? '아질산'
      : a.nitrate < WATER_RANGE.nitrate.min ? '질산염 부족'
        : a.oxygen < WATER_RANGE.oxygen.min ? '산소' : '';
  sf.cycleNote = blocked
    ? `순환이 ${blocked} 단계에서 막혀 있어요`
    : '먹이 → 암모니아 → 아질산 → 질산염 → 식물 흡수 → 정화수';
  return sf;
}

export function growHydro(sf) {
  if (sf.stage < 2) return { harvestedReady: 0, quality: 1 };
  const ok = climateStable(sf.env, Math.max(sf.stage, 2));
  const aquaOk = sf.stage < 4 || waterStable(sf.aqua);
  const quality = ok && aquaOk ? 1 : ok || aquaOk ? 0.7 : 0.45;
  const led = sf.env.ledHours >= 12 && sf.env.ledHours <= 16 ? 1 : 0.75;
  for (const b of sf.beds) {
    if (!b.crop || b.ready) continue;
    const crop = HYDRO_CROPS[b.crop];
    b.growth += quality * led;
    if (b.growth >= crop.days) { b.ready = true; b.growth = crop.days; }
  }
  return { quality };
}

export function plantHydro(sf, bedIndex, crop) {
  if (sf.stage < 2) return { ok: false, reason: 'locked' };
  if (!HYDRO_CROPS[crop]) return { ok: false, reason: 'crop' };
  const b = sf.beds[bedIndex];
  if (!b) return { ok: false, reason: 'bed' };
  if (b.crop && !b.ready) return { ok: false, reason: 'busy' };
  sf.beds[bedIndex] = { crop, growth: 0, ready: false };
  return { ok: true };
}

export function harvestHydro(sf, bedIndex) {
  const b = sf.beds[bedIndex];
  if (!b || !b.ready || !b.crop) return { ok: false, n: 0 };
  const crop = b.crop;
  const n = climateStable(sf.env, sf.stage) ? 2 : 1;
  sf.stock[crop] = (sf.stock[crop] || 0) + n;
  if (crop === 'basil' || crop === 'herb') sf.stock.tea = (sf.stock.tea || 0) + 1;
  sf.beds[bedIndex] = { crop: null, growth: 0, ready: false };
  return { ok: true, crop, n };
}

export function harvestAllReady(sf) {
  let n = 0;
  sf.beds.forEach((b, i) => { if (b.ready) { const r = harvestHydro(sf, i); if (r.ok) n += r.n; } });
  return n;
}

export function completeHarvestOrder(sf) {
  const have = (sf.stock.lettuce || 0) + (sf.stock.basil || 0) + (sf.stock.strawberry || 0) + (sf.stock.herb || 0);
  if (sf.stage < 5) return { ok: false, reason: 'stage' };
  if (sf.harvestOrderDone) return { ok: false, reason: 'done' };
  if (have < 6) return { ok: false, reason: 'need', have };
  let left = 6;
  for (const k of ['lettuce', 'basil', 'herb', 'strawberry']) {
    const take = Math.min(sf.stock[k] || 0, left);
    sf.stock[k] -= take;
    left -= take;
    if (!left) break;
  }
  sf.harvestOrderDone = true;
  return { ok: true };
}

export function makeDiagnosis(sf) {
  const pool = DIAGNOSIS_CARDS.filter((c) => sf.stage >= c.needStage && !sf.diagnosed.includes(c.id));
  if (!pool.length) {
    const any = DIAGNOSIS_CARDS.filter((c) => sf.stage >= c.needStage);
    if (!any.length) return null;
    return any[Math.floor(Math.random() * any.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

export function solveDiagnosis(sf, cardId, answer) {
  const card = DIAGNOSIS_CARDS.find((c) => c.id === cardId);
  if (!card) return { ok: false, reason: 'card' };
  if (sf.stage < card.needStage) return { ok: false, reason: 'locked' };
  if (answer !== card.answer) return { ok: false, reason: 'wrong', card };
  if (!sf.diagnosed.includes(card.id)) sf.diagnosed.push(card.id);
  sf.expertise += 1;
  if (card.answer === 'ecHigh' || card.answer === 'ecLow' || card.answer === 'phOff') unlockEncyclopedia(sf, 'ecph');
  if (card.answer === 'tempHigh' || card.answer === 'humidLow') unlockEncyclopedia(sf, 'climate');
  if (card.answer === 'oxygenLow' || card.answer === 'overfeed') unlockEncyclopedia(sf, 'aqua');
  sf.pendingCard = null;
  return { ok: true, card };
}

export function unlockEncyclopedia(sf, id) {
  if (!ENCYCLOPEDIA.some((e) => e.id === id)) return false;
  if (!sf.encyclopedia.includes(id)) sf.encyclopedia.push(id);
  return true;
}

export function visitorIncome(sf) {
  if (sf.stage < 5) return 0;
  const sat = visitorSatisfaction(sf);
  sf.satisfaction = sat;
  const visitors = Math.round(6 + sat / 8 + attractionCount(sf));
  sf.visitors = visitors;
  const ticket = sf.stage >= 6 ? 3500 : 2800;
  return visitors * ticket;
}

export function shopIncome(sf) {
  if (sf.stage < 6) return 0;
  let gold = 0;
  const sellOne = (key, price) => {
    if ((sf.stock[key] || 0) > 0) { sf.stock[key]--; gold += price; }
  };
  sellOne('lettuce', HYDRO_CROPS.lettuce.sell);
  sellOne('basil', HYDRO_CROPS.basil.sell);
  sellOne('herb', HYDRO_CROPS.herb.sell);
  sellOne('strawberry', HYDRO_CROPS.strawberry.sell);
  sellOne('tea', 9000);
  if (sf.visitors > 8) {
    sf.stock.kit = (sf.stock.kit || 0);
    gold += 8000; // 미니 수경키트 한 세트 (재고를 깎지 않는 후반 소액)
  }
  return gold;
}

export function outdoorClimate(season, weather) {
  const baseT = [18, 28, 16, 6][season] ?? 18;
  const rain = weather === 'rain' || weather === 'typhoon' ? 8 : weather === 'cloud' ? 3 : 0;
  return { temp: baseT, humidity: 50 + rain + (season === 1 ? 10 : 0) };
}

export function tickSmartfarmDay(sf, { season = 0, weather = 'sun', mode = 'hard', day = 0 } = {}) {
  const result = { cost: 0, income: 0, built: 0, card: null, climateOk: false, waterOk: false };
  if (!sf.learned) return result;
  const built = tickConstruction(sf);
  if (built.done) result.built = built.stage;
  if (sf.stage < 1 && !sf.constructing) return result;

  const outdoor = outdoorClimate(season, weather);
  const auto = sf.autoLevel;
  sf.env.temp = drift(sf.env.temp, sf.env.targetTemp, outdoor.temp + 4, auto, 1.4);
  sf.env.humidity = drift(sf.env.humidity, sf.env.targetHumidity, outdoor.humidity, auto, 2.2);
  if (sf.stage >= 2) {
    sf.env.ec = clamp(sf.env.ec + 0.08 + (Math.random() - 0.5) * 0.08 - (auto ? (sf.env.ec - sf.env.targetEc) * 0.4 : 0), 0.4, 3.2);
    sf.env.ph = clamp(sf.env.ph + (Math.random() - 0.48) * 0.08 - (auto ? (sf.env.ph - sf.env.targetPh) * 0.4 : 0), 4.8, 7.8);
  }
  if (sf.stage >= 3 || sf.constructing >= 4) cycleAquaponics(sf);
  growHydro(sf);

  result.climateOk = climateStable(sf.env, sf.stage);
  result.waterOk = sf.stage >= 3 ? waterStable(sf.aqua) : false;
  if (sf.stage >= 1 && inRange(sf.env.temp, CLIMATE_RANGE.temp) && inRange(sf.env.humidity, CLIMATE_RANGE.humidity)) sf.climateDays += 1;
  else sf.climateDays = 0;
  if (sf.stage >= 3 && waterStable(sf.aqua)) sf.waterDays += 1;
  else if (sf.stage >= 3) sf.waterDays = 0;

  if (result.climateOk && (sf.stage < 3 || result.waterOk)) sf.expertise += 1;

  if (sf.stage >= 2 && (!result.climateOk || (sf.stage >= 3 && Math.random() < 0.45))) {
    const card = makeDiagnosis(sf);
    if (card) { sf.pendingCard = card.id; result.card = card; }
  }

  result.cost = operatingCost(sf, mode);
  result.income = visitorIncome(sf) + shopIncome(sf);
  sf.lastCost = result.cost;
  sf.lastIncome = result.income;
  sf.satisfaction = visitorSatisfaction(sf);
  return result;
}

export function zoneUnlocked(sf, zone) {
  if (zone === 'exit' || zone === 'control') return sf.stage >= 1;
  if (zone === 'hydro') return sf.stage >= 2;
  if (zone === 'aqua') return sf.stage >= 4 || (sf.stage >= 3); // 3단계 뒤 연습 수조
  if (zone === 'culture') return sf.stage >= 5;
  if (zone === 'shop') return sf.stage >= 6;
  return false;
}

export function nextQuestHint(sf) {
  if (!sf.learned) return '스킬 창(K)에서 최종 스킬 「스마트팜 제작」을 배우세요';
  if (sf.constructing) return `${STAGES.find((s) => s.id === sf.constructing).name} 공사 중 · ${sf.constructLeft}일 남음`;
  if (sf.stage >= 6) return '꽃길 스마트팜이 개장했어요';
  const next = sf.stage + 1;
  const st = STAGES.find((s) => s.id === next);
  const need = expertiseNeed(next);
  if (!expertiseMet(sf, next)) return `${st.name} 준비 · ${need.text}`;
  return `${st.name} 투자 가능`;
}

export function applySaveMerge(savedS, fresh) {
  const base = emptySmartfarm();
  const merged = normalizeSmartfarm(savedS && savedS.smartfarm);
  if (fresh && typeof fresh === 'object') fresh.smartfarm = merged;
  return merged || base;
}

export function sensorBars(sf) {
  const rows = [
    { key: 'temp', value: sf.env.temp, range: CLIMATE_RANGE.temp },
    { key: 'humidity', value: sf.env.humidity, range: CLIMATE_RANGE.humidity },
  ];
  if (sf.stage >= 2) {
    rows.push({ key: 'ec', value: sf.env.ec, range: CLIMATE_RANGE.ec });
    rows.push({ key: 'ph', value: sf.env.ph, range: CLIMATE_RANGE.ph });
  }
  if (sf.stage >= 3) {
    rows.push({ key: 'ammonia', value: sf.aqua.ammonia, range: WATER_RANGE.ammonia });
    rows.push({ key: 'nitrate', value: sf.aqua.nitrate, range: WATER_RANGE.nitrate });
    rows.push({ key: 'oxygen', value: sf.aqua.oxygen, range: WATER_RANGE.oxygen });
  }
  return rows.map((r) => ({
    ...r,
    ok: inRange(r.value, r.range),
    label: r.range.label,
    unit: r.range.unit,
  }));
}
