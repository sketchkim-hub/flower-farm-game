// 구글 플레이 인앱 결제 (안드로이드 앱 전용)
//
// - 플러그인: cordova-plugin-purchase v13 (CdvPurchase). Capacitor 의 Cordova 호환 계층으로 동작하며,
//   네이티브 앱에서는 cordova.js 가 CdvPurchase 를 전역에 올려 줍니다.
// - Capacitor.isNativePlatform() 일 때만 결제를 씁니다. 웹에서는 상점만 보여 주고 '앱에서만 구매 가능'을 안내합니다.
// - 지급은 플러그인이 구매를 'approved'(결제 완료)로 알려 준 뒤에만 합니다. 지급한 뒤 finish() 로
//   확인(acknowledge)하거나 소모(consume)합니다.
// - 구매 소유권은 저장 칸(슬롯)과 따로 기기 저장소(IAP_KEY)에 둡니다. 저장 칸을 바꾸거나 새로 시작해도 유지됩니다.
// - 서버 검증 없음(클라이언트 전용). 위험은 docs/IAP.md 참고.

import { Capacitor } from '@capacitor/core';
import { IAP_PRODUCTS, productById } from './iapProducts.js';

const IAP_KEY = 'flowerfarm-iap-v1';

export const isNativeApp = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
};

function loadLedger() {
  const base = { owned: {}, decor: {}, cosmetics: {}, gems: 0, active: {}, processed: [] };
  try { return { ...base, ...JSON.parse(localStorage.getItem(IAP_KEY) || '{}') }; } catch { return base; }
}

export function createIAP({ grantGoods, onChange, notify }) {
  let L = loadLedger();
  const save = () => { try { localStorage.setItem(IAP_KEY, JSON.stringify(L)); } catch { /* 저장 불가 */ } };
  const changed = () => { save(); onChange?.(); };

  let store = null;
  let ready = false;
  let status = isNativeApp() ? 'loading' : 'web';   // web | loading | ready | unavailable
  const waiters = new Map(); // productId -> {resolve, timer}

  function settleId(id, r) {
    const w = waiters.get(id);
    if (!w) return;
    clearTimeout(w.timer); waiters.delete(id); w.resolve(r);
  }
  function settle(t, r) { for (const p of t.products || []) settleId(p.id, r); }
  function settleAll(r) { for (const id of [...waiters.keys()]) settleId(id, r); }

  function deliver(def) {
    const g = def.grant || {};
    if (g.gems) L.gems = (L.gems || 0) + g.gems;
    for (const d of g.decor || []) L.decor[d] = true;
    for (const c of g.cosmetics || []) L.cosmetics[c] = true;
    if (g.seeds || g.tonic) grantGoods?.({ seeds: g.seeds || {}, tonic: g.tonic || 0 });
    if (g.cosmetics?.length) grantGoods?.({ cosmetics: g.cosmetics });
  }

  // 결제 완료(approved)된 거래만 지급
  async function handleApproved(t) {
    try {
      if (t.isPending) { notify('⏳ 결제 승인을 기다리고 있어요. 결제가 끝나면 자동으로 지급돼요'); return; }
      const ids = (t.products || []).map((p) => p.id).filter((id) => productById(id));
      const txKey = t.purchaseId || t.transactionId;
      for (const id of ids) {
        const def = productById(id);
        if (def.type === 'consumable') {
          // 같은 거래를 두 번 지급하지 않도록 거래 번호를 기록
          if (txKey && L.processed.includes(txKey)) continue;
          deliver(def);
          if (txKey) { L.processed.push(txKey); if (L.processed.length > 200) L.processed.shift(); }
          notify(`${def.icon} ${def.title} 구매 완료! 보석 ${def.grant.gems}개를 받았어요`);
        } else if (!L.owned[id]) {
          deliver(def);
          L.owned[id] = true;
          notify(def.grant?.cosmetics
            ? `${def.icon} ${def.title} 구매 완료! 꾸미기에서 옷을 입혀 보세요`
            : `${def.icon} ${def.title} 구매 완료! 아래에서 장식을 놓거나 거둘 수 있어요`);
        }
        // 이미 가진 비소모성 상품이 다시 오면(복원·재설치) 다시 지급하지 않고 소유만 유지
        settleId(id, { ok: true });
      }
      changed();
    } catch (e) {
      console.warn('iap deliver', e);
    } finally {
      // 확인(acknowledge) / 소모(consume). 3일 안에 확인하지 않으면 구글이 자동 환불함
      try { await t.finish(); } catch (e) { console.warn('iap finish', e); }
    }
  }

  return {
    get status() { return status; },
    get native() { return isNativeApp(); },
    get gems() { return L.gems || 0; },
    owns: (id) => !!L.owned[id],
    hasDecor: (id) => !!L.decor[id],
    decorList: () => Object.keys(L.decor).filter((k) => L.decor[k]),
    hasCosmetic: (id) => !!L.cosmetics[id],
    cosmeticList: () => Object.keys(L.cosmetics || {}).filter((k) => L.cosmetics[k]),
    cosmeticMap: () => ({ ...(L.cosmetics || {}) }),
    isActive: (id) => L.active[id] !== false,
    setActive(id, on) { L.active[id] = !!on; changed(); },

    // 플레이 스토어가 알려 주는 현지 가격 (없으면 null → 제안 가격 표시)
    price(id) {
      try { return store?.get(id, window.CdvPurchase.Platform.GOOGLE_PLAY)?.pricing?.price || null; } catch { return null; }
    },
    canBuy(id) {
      if (!isNativeApp() || !ready) return false;
      try { return !!store.get(id, window.CdvPurchase.Platform.GOOGLE_PLAY)?.getOffer(); } catch { return false; }
    },

    async init() {
      if (!isNativeApp()) { status = 'web'; return; }
      const Cdv = await waitForCdv(8000);
      if (!Cdv) { status = 'unavailable'; onChange?.(); return; }
      store = Cdv.store;
      const GP = Cdv.Platform.GOOGLE_PLAY;
      store.register(IAP_PRODUCTS.map((p) => ({
        id: p.id, platform: GP,
        type: p.type === 'consumable' ? Cdv.ProductType.CONSUMABLE : Cdv.ProductType.NON_CONSUMABLE,
      })));
      store.when()
        .approved((t) => handleApproved(t))
        .pending((t) => {
          notify('⏳ 결제 승인을 기다리고 있어요. 결제가 끝나면 자동으로 지급돼요');
          settle(t, { ok: false, pending: true });
        })
        .productUpdated(() => onChange?.());
      store.error((e) => {
        if (e?.code === Cdv.ErrorCode.PAYMENT_CANCELLED) { notify('구매를 취소했어요'); settleAll({ ok: false, cancelled: true }); }
        else if (ready) { notify('결제 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요'); settleAll({ ok: false, error: true }); }
      });
      try {
        await store.initialize([GP]);
        ready = IAP_PRODUCTS.some((p) => { try { return !!store.get(p.id, GP)?.getOffer(); } catch { return false; } });
        status = ready ? 'ready' : 'unavailable';
      } catch { status = 'unavailable'; }
      onChange?.();
    },

    // 구매 시작. 결과는 approved 처리(지급) 뒤 또는 취소·오류 때 알려 줌
    async buy(id) {
      if (!isNativeApp()) return { ok: false, web: true };
      const def = productById(id);
      if (!def) return { ok: false };
      if (!ready) { notify('스토어에 연결하지 못했어요. 인터넷 연결을 확인하고 상점을 다시 열어 주세요'); return { ok: false }; }
      if (def.type === 'nonconsumable' && L.owned[id]) { notify('이미 가지고 있는 상품이에요'); return { ok: false }; }
      const Cdv = window.CdvPurchase;
      const offer = store.get(id, Cdv.Platform.GOOGLE_PLAY)?.getOffer();
      if (!offer) { notify('지금은 이 상품을 살 수 없어요 (스토어 상품 준비 중)'); return { ok: false }; }
      const result = new Promise((resolve) => {
        const timer = setTimeout(() => { waiters.delete(id); resolve({ ok: false, timeout: true }); }, 5 * 60 * 1000);
        waiters.set(id, { resolve, timer });
      });
      try {
        const err = await offer.order();
        if (err) {
          if (err.code === Cdv.ErrorCode.PAYMENT_CANCELLED) notify('구매를 취소했어요');
          else notify('구매를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요');
          settleId(id, { ok: false });
        }
      } catch { notify('구매를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요'); settleId(id, { ok: false }); }
      return result;
    },

    async restore() {
      if (!isNativeApp()) { notify('구매 복원은 안드로이드 앱에서만 할 수 있어요'); return; }
      if (!ready) { notify('스토어에 연결하지 못했어요. 인터넷 연결을 확인해 주세요'); return; }
      try {
        const err = await store.restorePurchases();
        if (err) notify('구매 복원에 실패했어요. 잠시 뒤 다시 시도해 주세요');
        else notify('🔄 구매 내역을 확인했어요. 한 번만 사는 상품은 다시 살아나요');
      } catch { notify('구매 복원에 실패했어요. 잠시 뒤 다시 시도해 주세요'); }
      onChange?.();
    },

    // 보석을 쓰기만 함. 화면 갱신은 물건을 넣은 뒤에 상점이 다시 그림
    spend(cost) {
      if ((L.gems || 0) < cost) return false;
      L.gems -= cost;
      save();
      return true;
    },

    refund(cost) {
      if (!cost) return;
      L.gems = (L.gems || 0) + cost;
      save();
    },

    // 출석·특별 주문처럼 게임 안에서 주는 보석. 결제 보석과 같은 지갑에 넣는다.
    grantGems(n) {
      const add = Math.max(0, Math.floor(Number(n) || 0));
      if (!add) return 0;
      L.gems = (L.gems || 0) + add;
      changed();
      return add;
    },

    // 보석으로 꾸미기 장식 사기
    spendGems(decorId, cost) {
      if (L.decor[decorId]) return false;
      if ((L.gems || 0) < cost) { notify(`💎 보석이 모자라요 · ${cost - (L.gems || 0)}개가 더 필요해요`); return false; }
      L.gems -= cost;
      L.decor[decorId] = true;
      changed();
      return true;
    },

    // 이미 결제한 보석이나 게임 머니로 장식을 넣기. 보석 차감은 호출하는 쪽이 한다.
    addDecor(decorId) {
      if (L.decor[decorId]) return false;
      L.decor[decorId] = true;
      changed();
      return true;
    },

    addCosmetic(itemId) {
      if (!L.cosmetics) L.cosmetics = {};
      if (L.cosmetics[itemId]) return false;
      L.cosmetics[itemId] = true;
      changed();
      return true;
    },
  };
}

function waitForCdv(ms) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => {
      if (window.CdvPurchase?.store) return resolve(window.CdvPurchase);
      if (Date.now() - t0 > ms) return resolve(null);
      setTimeout(tick, 150);
    };
    tick();
  });
}
