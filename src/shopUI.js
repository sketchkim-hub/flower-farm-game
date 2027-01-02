// 상점 화면: 씨앗 · 농자재 · 시설 · 꾸미기 · 보석 충전. 현금과 보석을 나란히 보여 준다.
import { IAP_PRODUCTS, GEM_ICON, seasonActive } from './iapProducts.js';
import { SEASONS } from './data.js';
import { won } from './economy.js';
import {
  seedOffers, supplyOffers, facilityOffers, decorOffers, FACILITY_GROUPS, freshGemContext,
  DECOR_CASH, DECOR_GEMS, characterCosmeticOffers,
} from './gemShop.js';
import { CHAR_SLOTS } from './character.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const SHOP_TABS = [
  ['seeds', '씨앗'],
  ['supply', '농자재'],
  ['facility', '시설'],
  ['decor', '꾸미기'],
  ['pay', '보석 충전'],
];

function payButtons(o, wallet) {
  if (o.status !== 'buy') return `<button type="button" class="pill" disabled>${esc(o.reason || '구매 불가')}</button>`;
  const gold = wallet.gold || 0;
  const gems = wallet.gems || 0;
  const parts = [];
  const packs = o.cashPacks || [{ n: o.cashQty || 1, cash: o.cost }];
  for (const p of packs) {
    const short = gold < p.cash;
    const label = o.kind === 'seed' || o.kind === 'supply'
      ? `<small>게임 머니</small>${p.n}개 · ${won(p.cash)}`
      : `<small>게임 머니</small>${won(p.cash)}`;
    parts.push(`<button type="button" class="pill cash${short ? ' short' : ''}" data-cash="${esc(o.spec)}" data-n="${p.n}">${label}</button>`);
  }
  if (o.gems) {
    const short = gems < o.gems;
    const bonus = o.bonus ? `<small class="shop-bonus">보너스 +${o.bonus}</small>` : '<small>보석</small>';
    const qty = (o.kind === 'seed' || o.kind === 'supply') ? ` · ${o.gemQty}개` : '';
    parts.push(`<button type="button" class="pill gem${short ? ' short' : ''}" data-gemspend="${esc(o.spec)}">${bonus}${GEM_ICON} ${o.gems}${qty}</button>`);
  }
  return `<div class="shop-pay">${parts.join('')}</div>`;
}

function itemRow(o, wallet) {
  const own = o.ownedQty != null ? `<div class="d">보유 ${o.ownedQty}</div>` : '';
  const season = o.inSeason ? ' <span class="shop-tag soft">제철</span>' : '';
  return `<div class="item shop-item${o.inSeason ? ' in-season' : ''}"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}${season}</div><div class="d">${esc(o.desc || '')}</div>${own}</div>${payButtons(o, wallet)}</div></div>`;
}

export function shopHtml(iap, ctx = freshGemContext(), tab = 'seeds') {
  const native = iap.native;
  const st = iap.status;
  const wallet = { gold: ctx.gold || 0, gems: iap.gems || 0 };
  let note = '';
  if (!native) note = '<p class="shop-note">📱 보석 충전(실물 결제)은 <b>안드로이드 앱에서만</b> 할 수 있어요. 씨앗·농자재·시설·꾸미기는 웹에서도 게임 머니나 가진 보석으로 살 수 있어요.</p>';
  else if (st === 'loading') note = '<p class="shop-note">스토어에 연결하는 중…</p>';
  else if (st !== 'ready') note = '<p class="shop-note">스토어에 연결하지 못했어요. 인터넷 연결과 구글 플레이 로그인을 확인해 주세요. 게임 머니 구매는 그대로 할 수 있어요.</p>';

  const card = (p) => {
    const owned = p.type === 'nonconsumable' && iap.owns(p.id);
    const price = iap.price(p.id) || `₩${p.krw.toLocaleString('ko-KR')}`;
    let btn;
    if (owned) btn = '<button type="button" class="pill" disabled>보유 중</button>';
    else if (!native) btn = '<button type="button" class="pill" disabled>앱에서만 구매 가능</button>';
    else btn = `<button type="button" class="pill shop-buy" data-buy="${p.id}" ${iap.canBuy(p.id) ? '' : 'disabled'}>${esc(price)}</button>`;
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${p.icon}</div><div class="shop-txt"><div class="t">${esc(p.title)}${p.seasonal ? ' <span class="shop-tag">기간 한정</span>' : ''}${p.type === 'nonconsumable' ? ' <span class="shop-tag soft">1회 구매</span>' : ''}</div><div class="d">${esc(p.desc)}</div></div>${btn}</div></div>`;
  };

  const packReady = (p) => {
    if (!p.optional) return true;
    if (iap.owns(p.id)) return true;
    if (!native) return true;
    if (st === 'loading') return true;
    return !!iap.canBuy(p.id);
  };
  const visible = IAP_PRODUCTS.filter((p) => (!p.seasonal || seasonActive(p.id) || iap.owns(p.id)) && packReady(p));
  const packs = visible.filter((p) => p.type === 'nonconsumable');
  const gems = visible.filter((p) => p.type === 'consumable');

  const decorRows = decorOffers(ctx).map((o) => {
    if (o.status === 'pack') return '';
    if (o.status === 'owned') {
      const on = iap.isActive(o.id);
      return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${on ? '농장에 놓여 있어요' : '보관 중'}</div></div><button type="button" class="pill" data-toggle="${esc(o.id)}">${on ? '거두기' : '놓기'}</button></div></div>`;
    }
    return itemRow(o, wallet);
  }).join('');

  const slotName = Object.fromEntries(CHAR_SLOTS);
  const cosRows = characterCosmeticOffers(ctx).map((o) => {
    if (o.unlock === 'free') return '';
    if (o.status === 'pack') return '';
    if (o.unlock === 'referral' && o.status !== 'owned') return '';
    const slot = slotName[o.slot] || o.slot;
    if (o.status === 'owned') {
      return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${esc(slot)} · 옷장에 있어요</div></div><button type="button" class="pill" data-wear="${esc(o.id)}">입히기</button></div></div>`;
    }
    if (o.status === 'locked') {
      return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${esc(o.desc)} · ${esc(o.reason)}</div></div><button type="button" class="pill" disabled>${esc(o.reason)}</button></div></div>`;
    }
    const short = (wallet.gems || 0) < o.gems;
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${esc(slot)} · ${esc(o.desc)}</div></div><button type="button" class="pill gem${short ? ' short' : ''}" data-gemspend="${esc(o.spec)}"><small>보석</small>${GEM_ICON} ${o.gems}</button></div></div>`;
  }).join('');

  const tabs = `<div class="tabs shop-tabs">${SHOP_TABS.map(([id, label]) => `<button type="button" data-tab="${id}" class="${id === tab ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const head = `<div class="shop-head"><span>💰 <b>${won(wallet.gold)}</b></span><span>${GEM_ICON} 보석 <b>${wallet.gems}</b></span>${native ? '<button type="button" class="pill" id="shopRestore">🔄 구매 복원</button>' : ''}</div>`;
  let body = '';
  if (tab === 'seeds') {
    const sea = SEASONS[ctx.season ?? 0] || SEASONS[0];
    body = `<p class="muted">지금은 <b>${sea}</b>. 제철 꽃이 노지에서 잘 자라요. 게임 머니는 1개·5개, 보석은 <b>실속 묶음 7개 (보너스 +2)</b>예요.</p><div class="shop-list">${seedOffers(ctx).map((o) => itemRow(o, wallet)).join('')}</div>`;
  } else if (tab === 'supply') {
    body = `<p class="muted">영양제·비료·농약이에요. 게임 머니는 5개, 보석은 <b>7개 (보너스 +2)</b>로 더 많이 받아요.</p><div class="shop-list">${supplyOffers(ctx).map((o) => itemRow(o, wallet)).join('')}</div>`;
  } else if (tab === 'facility') {
    const offers = facilityOffers(ctx);
    const blocks = FACILITY_GROUPS.map(([id, label]) => {
      const rows = offers.filter((o) => o.group === id);
      if (!rows.length) return '';
      return `<h3>${label}</h3><div class="shop-list">${rows.map((o) => itemRow(o, wallet)).join('')}</div>`;
    }).join('');
    body = `<p class="muted">시설과 장비는 게임 머니로도, 보석으로도 살 수 있어요. 레벨·선행 시설은 같아요. 비싼 시설일수록 보석이 현금보다 더 알찹니다. 부서진 온실은 온실 문 앞에서 고쳐요.</p>${blocks}`;
  } else if (tab === 'decor') {
    body = `<p class="muted">보기용 장식이에요. 수확이나 성장에는 영향이 없어요. 하나당 게임 머니 ${won(DECOR_CASH)} 또는 ${GEM_ICON} ${DECOR_GEMS}. 한정 장식은 꾸러미로만 받아요.</p>
      <p><button type="button" class="btn" id="shopLook" style="min-height:44px">주인 캐릭터 꾸미기</button></p>
      <div class="shop-list">${decorRows}</div>
      <h3>주인 캐릭터 옷</h3>
      <p class="muted">모자·머리·옷·장화·소품이에요. 기본 옷은 처음부터 있고, 어떤 옷은 레벨이나 수확·판매로 받아요. 보석 옷은 겉모습만 바뀌어요.</p>
      <div class="shop-list">${cosRows}</div>`;
  } else {
    body = `${note}
      <h3>🎁 꾸러미</h3><div class="shop-list">${packs.map(card).join('')}</div>
      <h3>${GEM_ICON} 보석 충전</h3><p class="muted">보석으로 씨앗·농자재를 사면 보너스 수량이 붙고, 시설은 현금보다 알차게 살 수 있어요.</p><div class="shop-list">${gems.map(card).join('')}</div>`;
  }

  return `<div class="shop">
    <h2>🛍️ 상점</h2>
    ${head}
    ${tabs}
    ${body}
    <p class="muted shop-foot">씨앗·농자재·시설·꾸미기는 게임 머니로도 살 수 있어요. 판매대는 시세·판매·꽃다발·주문·일꾼 자리예요.</p>
  </div>`;
}

export function bindShop(el, iap, { reopen, notify, onTab, onBuy, onLook, onWear }) {
  el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => onTab?.(b.dataset.tab)));
  el.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    await iap.buy(b.dataset.buy);
    reopen();
  }));
  el.querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.toggle;
    iap.setActive(id, !iap.isActive(id));
    reopen();
  }));
  el.querySelectorAll('[data-cash]').forEach((b) => (b.onclick = () => {
    onBuy?.(b.dataset.cash, 'cash', b.dataset.n ? +b.dataset.n : null);
  }));
  el.querySelectorAll('[data-gemspend]').forEach((b) => (b.onclick = () => {
    onBuy?.(b.dataset.gemspend, 'gems', null);
  }));
  const r = el.querySelector('#shopRestore');
  if (r) r.onclick = async () => { r.disabled = true; await iap.restore(); reopen(); };
  const look = el.querySelector('#shopLook');
  if (look) look.onclick = () => onLook?.();
  el.querySelectorAll('[data-wear]').forEach((b) => (b.onclick = () => onWear?.(b.dataset.wear)));
  void notify;
}

export const SHOP_CSS = `
.shop h3 { margin: 14px 0 6px; }
.shop-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.shop-tabs { position: sticky; top: 0; z-index: 1; background: var(--paper); padding: 4px 0 8px; }
.shop-tabs button { min-height: 44px; padding: 6px 12px; }
.shop-note { background: #fff6d8; border: 1px solid #ecd58a; border-radius: 10px; padding: 8px 10px; margin: 8px 0; }
.shop-list { display: grid; gap: 8px; }
.shop-row { display: flex; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.shop-ic { font-size: 28px; width: 36px; text-align: center; flex: none; }
.shop-txt { flex: 1 1 160px; min-width: 0; }
.shop-pay { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 100%; }
.shop-pay .pill { flex: 1 1 96px; min-height: 44px; min-width: 96px; max-width: 100%; white-space: normal; line-height: 1.2; padding: 6px 8px; text-align: center; }
.shop-pay .pill small { display: block; font-size: 10px; font-weight: 700; letter-spacing: 0; }
.shop-pay .pill.cash { background: #fff8e8; border-color: #e0b84a; color: #6a4a08; }
.shop-pay .pill.gem, .shop-item .pill.gem { background: #f3e9ff; border-color: #8a6cc9; color: #4c2f78; }
.shop-item .pill.gem, .shop-item .pill { min-height: 44px; min-width: 88px; }
.shop-item .d { word-break: keep-all; }
#shopLook { min-height: 44px; }
.shop-pay .pill.short { opacity: .55; }
.shop-bonus { background: #d7263d; color: #fff !important; border-radius: 6px; padding: 1px 5px; margin: 0 auto 2px; width: fit-content; }
.shop-item.in-season { border-color: #5e8c61; }
.shop-tag { font-size: 11px; background: #d7263d; color: #fff; border-radius: 6px; padding: 1px 5px; vertical-align: middle; }
.shop-tag.soft { background: #5e8c61; }
.shop-foot { margin-top: 12px; font-size: 12px; }
@media (min-width: 560px) {
  .shop-pay { flex: 0 1 auto; justify-content: flex-end; }
  .shop-pay .pill { flex: 0 1 auto; }
}
`;
