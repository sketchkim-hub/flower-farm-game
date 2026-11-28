// 게임 데이터: 절화 품종, 계절, 스킬, 주문

export const SEASONS = ['봄', '여름', '가을', '겨울'];
export const DAYS_PER_SEASON = 7;
export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

// days = 물 준 날 기준, 새싹 → 봉오리(수확 적기)까지 걸리는 일수
// 봉오리 다음 날 만개, 만개 후 2일이 지나면 시듦
export const FLOWERS = {
  tulip: {
    name: '튤립', icon: '🌷', color: '#FF8FAB', seasons: [0], days: 3, seed: 20, price: 18,
    tip: '봄 꽃. 꽃잎 끝에 색이 막 오른 봉오리일 때 잘라야 꽃병에서 오래 갑니다.',
  },
  rose: {
    name: '장미', icon: '🌹', color: '#D7263D', seasons: [0, 1, 2], days: 5, seed: 40, price: 32,
    tip: '꽃받침이 벌어지고 겉꽃잎이 1~2장 풀릴 때가 절화 적기입니다.',
  },
  sunflower: {
    name: '해바라기', icon: '🌻', color: '#F7C531', seasons: [1], days: 4, seed: 30, price: 26,
    tip: '여름 꽃. 혀꽃이 반쯤 펼쳐졌을 때 자르세요.',
  },
  lily: {
    name: '백합', icon: '🤍', color: '#FFF0F3', seasons: [1, 2], days: 5, seed: 45, price: 40,
    tip: '맨 아래 봉오리에 색이 들고 부풀었을 때 줄기째 수확합니다.',
  },
  chrysanthemum: {
    name: '국화', icon: '🏵️', color: '#F2A541', seasons: [2], days: 4, seed: 25, price: 22,
    tip: '가을 꽃. 꽃이 절반쯤 피었을 때 수확하면 2주 넘게 갑니다.',
  },
  gerbera: {
    name: '거베라', icon: '🌼', color: '#FF6B3D', seasons: [0, 2], days: 4, seed: 30, price: 28,
    tip: '바깥쪽 대롱꽃 2~3줄의 꽃가루가 보일 때가 적기입니다.',
  },
};
export const FLOWER_KEYS = Object.keys(FLOWERS);

export const QUALITY = {
  1: { label: '★', mult: 0.6 },
  2: { label: '★★', mult: 1.0 },
  3: { label: '★★★', mult: 1.5 },
};

export const TOOLS = [
  { id: 'hoe', name: '괭이', icon: '⛏️', key: '1', desc: '잔디를 갈아 밭을 만듭니다' },
  { id: 'seed', name: '씨앗', icon: '🌰', key: '2', desc: '갈아 둔 밭에 씨앗을 심습니다 ([ ] 로 품종 변경)' },
  { id: 'can', name: '물뿌리개', icon: '🚿', key: '3', desc: '물을 줍니다 (우물에서 채우기)' },
  { id: 'fert', name: '비료', icon: '🧪', key: '4', desc: '수확량 +1 송이' },
  { id: 'shears', name: '전정가위', icon: '✂️', key: '5', desc: '꽃을 잘라 수확합니다' },
];

// 패시브 스킬: 레벨업마다 스킬 포인트 1
export const PASSIVES = {
  greenThumb: { name: '재배 숙련', icon: '🌱', max: 3, desc: (l) => `매일 성장이 한 단계 더 진행될 확률 ${l * 15}%` },
  irrigation: { name: '물관리', icon: '💧', max: 3, desc: (l) => ['한 칸에 물주기', '앞쪽 3칸에 물주기', '주변 3×3 물주기', '3×3 + 물통 용량 2배'][l] },
  cutTiming: { name: '절화 감각', icon: '✂️', max: 3, desc: (l) => `수확할 때 송이 +${l}${l >= 3 ? ', 만개한 꽃도 ★★' : ''}` },
  floristry: { name: '플로리스트', icon: '💐', max: 3, desc: (l) => `꽃다발 가치 +${l * 20}%` },
  bargain: { name: '시장 협상', icon: '💰', max: 3, desc: (l) => `판매 가격 +${l * 10}%` },
  postHarvest: { name: '선도 유지', icon: '❄️', max: 3, desc: (l) => `하루 선도 감소 ${[25, 18, 12, 6][l]}% (저장고는 ${[5, 4, 2, 0][l]}%)` },
  greenhouse: { name: '온실 관리', icon: '🏡', max: 3, desc: (l) => ['온실 잠김', '온실 베드 6칸 개방 (계절 무관 재배)', '온실 베드 10칸', '온실 10칸 + 자동 관수'][l] },
  stamina: { name: '체력 단련', icon: '💪', max: 3, desc: (l) => `최대 체력 ${100 + l * 25}` },
};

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
