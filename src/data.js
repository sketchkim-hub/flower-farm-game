// 게임 데이터: 절화 품종, 계절, 스킬, 주문
import { careShape } from './care.js';

// 영양제 아이콘 (이모지 🧴 는 기기에 따라 안 보여서 직접 그린 SVG 사용)
export const TONIC_ICON = '<svg class="ico-tonic" viewBox="0 0 32 32" width="1em" height="1em" aria-label="영양제"><rect x="12" y="2" width="8" height="5" rx="1.5" fill="#2f7d3b"/><rect x="13.5" y="6" width="5" height="4" fill="#cfe8c2"/><path d="M10 12c0-1.7 1.3-3 3-3h6c1.7 0 3 1.3 3 3v15c0 1.7-1.3 3-3 3h-6c-1.7 0-3-1.3-3-3z" fill="#5fcf5a" stroke="#2f7d3b" stroke-width="1.5"/><path d="M16 15c3 0 4.5 2.5 4 5.5-3 0-4.5-2.5-4-5.5z" fill="#ffffff"/><path d="M16 15c-3 0-4.5 2.5-4 5.5 3 0 4.5-2.5 4-5.5z" fill="#e9ffd9"/><path d="M16 17v8" stroke="#2f7d3b" stroke-width="1.3"/><path d="M12 24h8" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.2"/></svg>';
export const TONIC_TXT = '💚';
export const SPRAY_ICON = '<svg class="ico-tool" viewBox="0 0 32 32" width="1em" height="1em" aria-label="농약"><rect x="9" y="12" width="12" height="16" rx="3" fill="#4FA3C7" stroke="#2f6f8f" stroke-width="1.3"/><rect x="11" y="8" width="8" height="5" rx="1" fill="#2f6f8f"/><path d="M19 9 h7 v3" stroke="#555" stroke-width="2" fill="none"/><circle cx="27" cy="15" r="1.2" fill="#9be0f0"/><circle cx="29" cy="18" r="1" fill="#9be0f0"/><circle cx="26" cy="19" r="1" fill="#9be0f0"/><path d="M12 20 h6" stroke="#fff" stroke-width="1.5"/></svg>';
// 호미 아이콘 (이모지가 없어서 SVG)
export const WEEDER_ICON = '<svg class="ico-tool" viewBox="0 0 32 32" width="1em" height="1em" aria-label="호미"><path d="M6 27 L17 14" stroke="#8a5a32" stroke-width="3.2" stroke-linecap="round"/><path d="M15 16 C17 9 23 5 28 6 C26 10 22 14 15 16z" fill="#9aa3ab" stroke="#5f666d" stroke-width="1.4" stroke-linejoin="round"/><circle cx="7" cy="26" r="2.2" fill="#6b4425"/></svg>'; // 글자만 쓰는 곳(알림·안내 문구·떠오르는 글자)

export const SEASONS = ['봄', '여름', '가을', '겨울'];
export const DAYS_PER_SEASON = 7;
export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

// seed = 씨앗 1개 값(원). 판매가는 economy.js 의 경매 시세를 따름
// days = 물 준 날 기준, 새싹 → 봉오리(수확 적기)까지 걸리는 일수
// 봉오리 다음 날 만개, 만개 후 2일이 지나면 시듦
export const FLOWERS = {
  tulip: {
    kind: 'flower', name: '튤립', icon: '🌷', color: '#FF8FAB', seasons: [0], days: 3, seed: 9000,
    tip: '봄 꽃. 꽃잎 끝에 색이 막 오른 봉오리일 때 잘라야 꽃병에서 오래 갑니다.',
  },
  rose: {
    kind: 'flower', name: '장미', icon: '🌹', color: '#D7263D', seasons: [0, 1, 2], days: 5, seed: 15000,
    tip: '꽃받침이 벌어지고 겉꽃잎이 1~2장 풀릴 때가 절화 적기입니다.',
  },
  sunflower: {
    kind: 'flower', name: '해바라기', icon: '🌻', color: '#F7C531', seasons: [1], days: 4, seed: 8000,
    tip: '여름 꽃. 혀꽃이 반쯤 펼쳐졌을 때 자르세요.',
  },
  lily: {
    kind: 'flower', name: '백합', icon: '🤍', color: '#FFF0F3', seasons: [1, 2], days: 5, seed: 20000,
    tip: '맨 아래 봉오리에 색이 들고 부풀었을 때 줄기째 수확합니다.',
  },
  chrysanthemum: {
    kind: 'flower', name: '국화', icon: '🏵️', color: '#F2A541', seasons: [2], days: 4, seed: 8000,
    tip: '가을 꽃. 꽃이 절반쯤 피었을 때 수확하면 2주 넘게 갑니다.',
  },
  gerbera: {
    kind: 'flower', name: '거베라', icon: '🌼', color: '#FF6B3D', seasons: [0, 2], days: 4, seed: 7000,
    tip: '바깥쪽 대롱꽃 2~3줄의 꽃가루가 보일 때가 적기입니다.',
  },
  // ── 시장 필수 절화 · 소재 ──
  carnation: {
    name: '카네이션', icon: '🌺', color: '#E8475F', kind: 'flower', seasons: [0, 2], days: 4, seed: 9000,
    tip: '어버이날·스승의날 대표 꽃. 꽃잎이 꽃받침 위로 2cm쯤 올라온 봉오리 때 수확합니다.',
  },
  lisianthus: {
    name: '리시안셔스', icon: '🪻', color: '#8A5CC9', kind: 'flower', seasons: [1, 2], days: 5, seed: 12000,
    tip: '한 줄기에 꽃이 2~3송이 피었을 때 자릅니다. 결혼식 꽃다발 단골.',
  },
  gypsophila: {
    name: '안개꽃', icon: '☁️', color: '#FFFFFF', kind: 'filler', seasons: [0, 1], days: 4, seed: 10000,
    tip: '꽃다발을 풍성하게 채우는 소재. 잔꽃이 30~50% 피었을 때 수확합니다. 꽃다발에 넣으면 +15%.',
  },
  eucalyptus: {
    name: '유칼립투스', icon: '🌿', color: '#9DB8A8', kind: 'foliage', seasons: [0, 1, 2], days: 6, regrow: 2, seed: 25000,
    tip: '은청색 잎을 파는 절엽 소재. 한 번 심으면 자른 뒤 이틀 만에 다시 자라 계속 수확합니다. 꽃다발에 넣으면 +15%.',
  },
  // ── 들꽃 (심을 수 없고 풀밭에서 채취) ──
  violet: { name: '제비꽃', icon: '🟣', color: '#7B4FC9', kind: 'wild', wild: true, seasons: [0], tip: '봄 들꽃' },
  dandelion: { name: '민들레', icon: '🌼', color: '#F7D23E', kind: 'wild', wild: true, seasons: [0], tip: '봄 들꽃' },
  pink: { name: '패랭이꽃', icon: '🩷', color: '#F06C9B', kind: 'wild', wild: true, seasons: [1], tip: '여름 들꽃' },
  fleabane: { name: '개망초', icon: '🤍', color: '#FFFFFF', kind: 'wild', wild: true, seasons: [1], tip: '여름 들꽃' },
  guJeolCho: { name: '구절초', icon: '🌸', color: '#FBF6F0', kind: 'wild', wild: true, seasons: [2], tip: '가을 들꽃' },
  aster: { name: '쑥부쟁이', icon: '💜', color: '#B9A6E8', kind: 'wild', wild: true, seasons: [2], tip: '가을 들꽃' },
  reed: { name: '갈대', icon: '🌾', color: '#8A6A45', kind: 'wild', wild: true, seasons: [2, 3], tip: '연못가 갈대. 가을 이삭, 겨울엔 마른 소재' },
  silvergrass: { name: '억새', icon: '🌾', color: '#D9D2BF', kind: 'wild', wild: true, seasons: [2, 3], tip: '언덕 억새. 은빛 이삭은 드라이플라워 소재' },
};
export const FLOWER_KEYS = Object.keys(FLOWERS);
export const PLANTABLE = FLOWER_KEYS.filter((k) => !FLOWERS[k].wild);
export const KIND_LABEL = { flower: '절화', filler: '소재 (채움꽃)', foliage: '소재 (절엽)', wild: '들꽃' };
// 계절별 들꽃 (채취 자리마다 둘 중 하나)
export const WILD_BY_SEASON = [['violet', 'dandelion'], ['pink', 'fleabane'], ['guJeolCho', 'aster'], []];

// 농장 확장: 레벨과 돈으로 땅을 사고 온실을 짓는 단계
export const EXPANSIONS = [
  { id: 'north', name: '북쪽 밭 임차·매입', icon: '🧭', level: 2, cost: 6000000, desc: '밭 18칸 (약 600평). 돌과 잡초를 괭이로 개간해야 씁니다' },
  { id: 'gh1', name: '온실 1호 (비닐하우스) 재건', icon: '🔧', level: 3, cost: 18000000, desc: '서쪽 낡은 하우스 골조·비닐·보온커튼을 새로. 베드 6칸, 계절과 상관없이 재배' },
  { id: 'south', name: '남쪽 밭 임차·매입', icon: '🧭', level: 4, cost: 9000000, desc: '연못 옆 밭 18칸 (개간 필요)' },
  { id: 'gh1b', name: '온실 1호 증설', icon: '🪴', level: 5, cost: 8000000, req: 'gh1', desc: '온실 1호 베드 10칸 (골조 연장·양액 배관)' },
  { id: 'east', name: '동쪽 언덕 밭 매입', icon: '⛰️', level: 6, cost: 15000000, desc: '저온 저장고 너머 밭 16칸 (개간 필요)' },
  { id: 'gh2', name: '온실 2호 (유리온실) 신축', icon: '🏗️', level: 8, cost: 50000000, req: 'gh1b', desc: '새 유리온실 베드 10칸 · 비닐하우스보다 덜 낡아요' },
  { id: 'tank1', name: '온실 1호 물탱크 설치', icon: '🛢️', level: 3, cost: 2500000, req: 'gh1', desc: '수도 밸브만 열면 온실 1호 베드에 매일 아침 물이 자동 공급' },
  { id: 'coolerPlus', name: '저온 저장고 증설', icon: '❄️', level: 4, cost: 6000000, desc: '저장고 용량 +300속 (냉동기·패널 추가)' },
  { id: 'tank2', name: '온실 2호 물탱크 설치', icon: '🛢️', level: 8, cost: 3000000, req: 'gh2', desc: '온실 2호 자동 급수 (밸브를 열면 매일 아침 물 공급)' },
];
// 확장 목록 표시 순서 (레벨 순)
EXPANSIONS.sort((a, b) => a.level - b.level);

// 수확물 운반 도구: 가방(=들고 다닐 수 있는 속(10송이 묶음) 수) 상한. 상점 '운반 도구' 탭에서 업그레이드
export const CARRIERS = [
  { id: 'small', name: '작은 바구니', icon: '🧺', cap: 30, level: 1, cost: 0, model: 'Basket', scale: 0.75, desc: '처음 들고 시작하는 손바구니' },
  { id: 'basket', name: '큰 꽃바구니', icon: '🧺', cap: 60, level: 2, cost: 30000, model: 'Basket', scale: 1.1, desc: '팔에 거는 큰 버들 바구니' },
  { id: 'barrow', name: '손수레', icon: '🛒', cap: 120, level: 3, cost: 150000, model: 'Wheelbarrow', desc: '외바퀴 수레. 뒤에 끌고 다녀요' },
  { id: 'cart', name: '꽃 카트', icon: '🛻', cap: 240, level: 5, cost: 600000, model: 'FlowerCart', desc: '양동이를 실은 네 바퀴 나무 수레' },
  { id: 'ecart', name: '전동 운반차', icon: '🚙', cap: 400, level: 7, cost: 8000000, model: 'ECart', desc: '태양광 지붕을 단 작은 전기 트럭' },
];
// 노지 비닐 터널 (겨울 동해 방지): 구역별로 사서 설치. 겨울에 씌워져 얼지 않고, 제철이 아닌 꽃도 천천히 자람
export const VINYL = {
  base: { name: '앞마당 꽃밭', cost: 1500000 },
  north: { name: '북쪽 밭', cost: 1200000 },
  south: { name: '남쪽 밭', cost: 1200000 },
  east: { name: '동쪽 언덕 밭', cost: 1000000 },
};
// 관리기 (보행형 경운기): 기계 조작 스킬 1단계 이상 + 돈
export const TILLER = { name: '관리기', level: 4, cost: 3500000 };
export const TILLER_ICON = '<svg class="ico-tool" viewBox="0 0 32 32" width="1em" height="1em" aria-label="관리기"><path d="M20 6 L27 3 M22 9 L29 6" stroke="#2f3336" stroke-width="2" stroke-linecap="round"/><rect x="9" y="9" width="12" height="10" rx="2" fill="#d9473a" stroke="#8c2a22" stroke-width="1.2"/><rect x="11" y="6" width="7" height="4" rx="1.5" fill="#d9473a"/><circle cx="20" cy="23" r="4" fill="#2e2e30"/><circle cx="20" cy="23" r="1.5" fill="#9aa3ab"/><path d="M4 24 h9 M6 20 v8 M10 20 v8" stroke="#9aa3ab" stroke-width="2" stroke-linecap="round"/><path d="M19 9 L23 6" stroke="#2f3336" stroke-width="2"/></svg>';
export const TANK_CAP = 120; // 물탱크 용량 (베드 1칸 하루 = 1)

export const QUALITY = {
  1: { label: '★', mult: 0.6 },
  2: { label: '★★', mult: 1.0 },
  3: { label: '★★★', mult: 1.5 },
};

export const TOOLS = [
  { id: 'hoe', name: '괭이', icon: '⛏️', key: '1', desc: '잔디를 갈아 밭을 만들고, 새로 산 땅의 돌·잡초를 개간합니다' },
  { id: 'seed', name: '씨앗', icon: '🌰', key: '2', desc: '갈아 둔 밭에 씨앗을 심습니다 ([ ] 로 품종 변경)' },
  { id: 'can', name: '물뿌리개', icon: '🚿', key: '3', desc: '물을 줍니다 (우물에서 채우기)' },
  { id: 'fert', name: '비료', icon: '🧪', key: '4', desc: '뿌린 칸은 수확량 +2속 (주황 알갱이). 한 번에 덮는 칸 수는 비료 숙련 스킬(K). 영양제(7번, 성장 +1일)와 달라요' },
  { id: 'shears', name: '전정가위', icon: '✂️', key: '5', desc: '꽃을 잘라 수확합니다' },
  { id: 'weeder', name: '호미', icon: WEEDER_ICON, key: '6', desc: '꽃 사이에 자란 잡초를 뽑습니다. 잡초가 있으면 그 칸은 자라지 않아요' },
];

// 패시브 스킬: 레벨업마다 스킬 포인트 1
export const PASSIVES = {
  greenThumb: { name: '재배 숙련', icon: '🌱', max: 3, desc: (l) => `매일 성장이 한 단계 더 진행될 확률 ${l * 15}%` },
  irrigation: { name: '물관리', icon: '💧', max: 3, desc: (l) => ['한 칸에 물주기', '앞쪽 3칸에 물주기', '주변 3×3 물주기', '3×3 + 물통 용량 2배'][l] },
  cutTiming: { name: '절화 감각', icon: '✂️', max: 3, desc: (l) => `수확할 때 +${l * 2}속${l >= 3 ? ', 만개한 꽃도 ★★' : ''}` },
  floristry: { name: '플로리스트', icon: '💐', max: 3, desc: (l) => `꽃다발 가치 +${l * 20}%` },
  bargain: { name: '시장 협상', icon: '💰', max: 3, desc: (l) => `판매 가격 +${l * 10}%` },
  postHarvest: { name: '선도 유지', icon: '❄️', max: 3, desc: (l) => `하루 선도 감소 ${[25, 18, 12, 6][l]}% (저장고는 ${[5, 4, 2, 0][l]}%)` },
  storage: { name: '저장고 확장', icon: '🏭', max: 2, desc: (l) => `저온 저장고 용량 ${[1, 2, 3][l] || 1}배 (기본 → 2배 → 3배)` },
  greenhouse: { name: '온실 관리', icon: '🏡', max: 3, desc: (l) => ['기본', '온실 꽃 하루 더 자랄 확률 +15%', '온실 성장 확률 +30%', '온실 성장 +30% · 물탱크 하루 보충량 2배'][l] },
  clearing: { name: '개간', icon: '🪓', max: 3, desc: (l) => `돌·잡초 정리 체력 ${[4, 3, 2, 1][l]}${l >= 2 ? ' · 정리하면 바로 갈린 밭 · 🚜 개간 모드(0번): 빈 풀밭에 밭을 직접 일구기 (최대 ' + (l >= 3 ? 36 : 12) + '칸)' : ' · 2단계부터 빈 풀밭에 밭을 직접 일굴 수 있어요'}${l >= 3 ? ' · 앞쪽 3칸 한 번에' : ''}` },
  machinery: { name: '기계 조작', icon: '🚜', max: 3, desc: (l) => ['관리기를 살 수 없음', '관리기: 시든·언 꽃 일괄 정리 + 다시 갈기', '관리기: + 잡초까지 정리, 체력 소모 절반', '관리기: + 잔디·돌·잡초 땅 개간까지 한 번에'][l] },
  foraging: { name: '들꽃 채집', icon: '🧺', max: 3, desc: (l) => `들꽃 채취 +${l}속 · 다시 피는 데 ${[3, 3, 2, 2][l]}일${l >= 3 ? ' · 들꽃 ★★★' : ''}` },
  stamina: { name: '체력 단련', icon: '💪', max: 3, desc: (l) => `최대 체력 ${100 + l * 25}` },
  // 직접 줄 때 1개로 면적 전체를 덮음. 저장에 키가 없으면 0단계. 일꾼은 이 스킬을 쓰지 않고 칸마다 1개
  tonicCare: { name: '영양제 숙련', icon: TONIC_ICON, max: 3, area: true, desc: (l) => careAreaText(l, 'grow', '직접 주면 영양제 1병으로 그 칸을 모두 덮어요. 일꾼은 칸마다 1병') },
  fertCare: { name: '비료 숙련', icon: '🧪', max: 3, area: true, desc: (l) => careAreaText(l, 'grow', '직접 뿌리면 비료 1포로 그 칸을 모두 덮어요. 일꾼은 칸마다 1포') },
  sprayCare: { name: '농약 숙련', icon: SPRAY_ICON, max: 3, area: true, desc: (l) => careAreaText(l, 'spray', '직접 뿌리면 농약 1병으로 그 칸을 치료하고 3일 예방해요. 방제 일꾼은 칸마다 1병. 체력 2') },
};

function careAreaText(level, kind, tail) {
  const { cols, rows } = careShape(level, kind);
  return `<b>한 번에 ${cols}×${rows}칸</b> · ${tail}`;
}

// 액티브 스킬: 스킬 포인트 2로 배움, 하루 1번
export const ACTIVES = {
  rain: { name: '단비 부르기', icon: '🌧️', key: 'Z', cost: 2, stamina: 30, desc: '야외 밭 전체에 비를 내려 물을 줍니다' },
  bloom: { name: '성장의 손길', icon: '✨', key: 'X', cost: 2, stamina: 40, desc: '주변 반경 3m 밭의 성장을 한 단계 앞당깁니다 (봉오리까지만)' },
  swift: { name: '신속 수확', icon: '🌀', key: 'C', cost: 2, stamina: 25, desc: '주변 반경 4m의 봉오리 꽃을 한 번에 최상품으로 수확합니다' },
};

export const ORDER_CLIENTS = [
  { who: '웨딩홀', icon: '💒' }, { who: '꽃집 "봄날"', icon: '🏪' }, { who: '호텔 로비', icon: '🏨' },
  { who: '카페 주인', icon: '☕' }, { who: '졸업식', icon: '🎓' }, { who: '이웃 할머니', icon: '👵' },
];

export function xpForLevel(level) {
  return 40 + level * 30;
}

// 난이도별 시설·장비 가격: 위 값은 '현실' 기준(원). main.js 가 난이도에 맞춰 priceScale.f 를 바꿈
export const priceScale = { f: 1 };
export const scaledPrice = (base) => (base ? Math.max(10000, Math.round((base * priceScale.f) / 10000) * 10000) : 0);
function scaleCost(o) {
  const base = o.cost;
  o.baseCost = base;
  Object.defineProperty(o, 'cost', { get: () => scaledPrice(base), enumerable: true });
}
EXPANSIONS.forEach(scaleCost);
CARRIERS.forEach(scaleCost);
Object.values(VINYL).forEach(scaleCost);
scaleCost(TILLER);
