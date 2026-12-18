// 구글 플레이 인앱 상품 목록 (초기 설계안 — 가격은 Play Console 등록 가격이 기준이며 테스트 후 조정)
//
// 원칙: 결제 우위(pay-to-win) 없음. 꾸미기 장식과 편의용 소모품(씨앗·영양제)만 판매하고,
//       돈(gold)·성장 속도·판매가를 직접 올려 주는 상품은 두지 않습니다.
// 게임 안 화폐는 '돈(원, S.gold)' 하나뿐이고 보석은 없습니다. 그래서 보석 묶음은 새로 만드는
// '보석(💎)' 화폐로 주고, 보석은 상점에서 '꾸미기 장식'으로만 바꿀 수 있게 했습니다.

export const GEM_ICON = '💎';

// 꾸미기 장식 (농장 집 앞·길가에 놓이는 보기용 소품. 게임 능력에는 영향 없음)
export const DECORATIONS = {
  deco_flower_arch: { name: '꽃 아치', icon: '🌸', desc: '집 앞 길을 꾸미는 꽃 아치', gems: 40 },
  deco_painted_fence: { name: '알록달록 울타리', icon: '🌈', desc: '알록달록 칠한 보기용 울타리', gems: 40, group: 'fence' },
  deco_flower_pots: { name: '꽃 화분 세트', icon: '🪴', desc: '여러 색 꽃이 담긴 화분 3개', gems: 40, group: 'pot' },
  deco_starter_lantern: { name: '스타터 등불', icon: '🏮', desc: '스타터 팩에만 들어 있는 한정 등불', gems: 0 },
  deco_snow_fence: { name: '눈 덮인 울타리', icon: '❄️', desc: '겨울 한정 · 눈이 소복이 쌓인 울타리', gems: 0, group: 'fence' },
  deco_xmas_tree_pot: { name: '크리스마스 트리 화분', icon: '🎄', desc: '겨울 한정 · 장식한 작은 트리 화분', gems: 0, group: 'pot' },
  deco_poinsettia: { name: '포인세티아 화분', icon: '🌺', desc: '겨울 한정 · 빨간 포인세티아 화분', gems: 0, group: 'pot' },
};

// 계절 한정 판매 기간 (한국 시간 기준). 다음 계절에는 여기에 새 항목을 추가하면 됩니다.
// 예) { id: 'season_spring_2027', from: '2027-03-01T00:00:00+09:00', to: '2027-05-31T23:59:59+09:00' }
export const SEASON_WINDOWS = [
  { id: 'season_winter_2026', from: '2026-12-01T00:00:00+09:00', to: '2027-02-28T23:59:59+09:00' },
];

// type: 'nonconsumable' = 한 번만 사는 상품, 'consumable' = 여러 번 살 수 있는 상품
// krw: 제안 가격 (실제 표시 가격은 구글 플레이가 알려 주는 가격을 씀)
export const IAP_PRODUCTS = [
  {
    id: 'starter_pack', type: 'nonconsumable', krw: 1200, icon: '🎁', title: '스타터 팩',
    desc: '튤립 씨앗 5개 · 거베라 씨앗 5개 · 영양제 3병 + 한정 장식 「스타터 등불」 (한 번만 구매)',
    grant: { seeds: { tulip: 5, gerbera: 5 }, tonic: 3, decor: ['deco_starter_lantern'] },
  },
  {
    id: 'deco_fence_pack', type: 'nonconsumable', krw: 1900, icon: '🌈', title: '알록달록 울타리 세트',
    desc: '농장을 꾸미는 보기용 알록달록 울타리 + 꽃 아치 (야생동물 막기 기능은 없어요)',
    grant: { decor: ['deco_painted_fence', 'deco_flower_arch'] },
  },
  {
    id: 'deco_pot_pack', type: 'nonconsumable', krw: 1500, icon: '🪴', title: '꽃 화분 세트',
    desc: '여러 색 꽃이 담긴 화분 3개로 농장을 꾸며요',
    grant: { decor: ['deco_flower_pots'] },
  },
  {
    id: 'season_winter_2026', type: 'nonconsumable', krw: 2500, icon: '🎄', title: '겨울 한정 세트',
    desc: '눈 덮인 울타리 + 크리스마스 트리 화분 + 포인세티아 화분 (겨울 기간 한정)',
    grant: { decor: ['deco_snow_fence', 'deco_xmas_tree_pot', 'deco_poinsettia'] }, seasonal: true,
  },
  { id: 'gems_small', type: 'consumable', krw: 1200, icon: '💎', title: '보석 주머니 (소)', desc: '보석 50개 · 상점에서 꾸미기 장식으로 바꿀 수 있어요', grant: { gems: 50 } },
  { id: 'gems_medium', type: 'consumable', krw: 3300, icon: '💎', title: '보석 주머니 (중)', desc: '보석 150개 · 상점에서 꾸미기 장식으로 바꿀 수 있어요', grant: { gems: 150 } },
  { id: 'gems_large', type: 'consumable', krw: 6600, icon: '💎', title: '보석 상자 (대)', desc: '보석 330개 · 상점에서 꾸미기 장식으로 바꿀 수 있어요', grant: { gems: 330 } },
];

export const productById = (id) => IAP_PRODUCTS.find((p) => p.id === id);

export function seasonActive(id, now = Date.now()) {
  const w = SEASON_WINDOWS.find((s) => s.id === id);
  if (!w) return false;
  return now >= Date.parse(w.from) && now <= Date.parse(w.to);
}
