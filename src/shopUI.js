// 인앱 상점 화면 (한국어 · 모바일 터치 우선)
import { IAP_PRODUCTS, DECORATIONS, GEM_ICON, seasonActive } from './iapProducts.js';
import { seedOffers, supplyOffers, facilityOffers, freshGemContext } from './gemShop.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TABS = [
  ['pay', '결제'],
  ['decor', '꾸미기'],
  ['seed', '씨앗'],
  ['supply', '농자재'],
  ['facility', '시설'],
];

function gemRows(offers, gems) {
  return offers.map((o) => {
    const short = o.status === 'buy' && gems < o.gems;
    const label = o.status === 'buy' ? `${GEM_ICON} ${o.gems}` : esc(o.reason);
    const btn = o.status === 'buy'
      ? `<button class="pill${short ? ' short' : ''}" data-gemspend="${esc(o.spec)}">${label}</button>`
      : `<button class="pill" disabled>${label}</button>`;
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${esc(o.desc)}</div></div>${btn}</div></div>`;
  }).join('');
}

export function shopHtml(iap, ctx = freshGemContext(), tab = 'pay') {
  const native = iap.native;
  const st = iap.status;
  let note = '';
  if (!native) note = '<p class="shop-note">📱 구매는 <b>안드로이드 앱에서만</b> 할 수 있어요. 웹에서는 상품 소개만 보여 드려요.</p>';
  else if (st === 'loading') note = '<p class="shop-note">스토어에 연결하는 중…</p>';
  else if (st !== 'ready') note = '<p class="shop-note">스토어에 연결하지 못했어요. 인터넷 연결과 구글 플레이 로그인을 확인해 주세요.</p>';

  const card = (p) => {
    const owned = p.type === 'nonconsumable' && iap.owns(p.id);
    const price = iap.price(p.id) || `₩${p.krw.toLocaleString('ko-KR')}`;
    let btn;
    if (owned) btn = '<button class="pill" disabled>보유 중</button>';
    else if (!native) btn = '<button class="pill" disabled>앱에서만 구매 가능</button>';
    else btn = `<button class="pill shop-buy" data-buy="${p.id}" ${iap.canBuy(p.id) ? '' : 'disabled'}>${esc(price)}</button>`;
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${p.icon}</div><div class="shop-txt"><div class="t">${esc(p.title)}${p.seasonal ? ' <span class="shop-tag">기간 한정</span>' : ''}${p.type === 'nonconsumable' ? ' <span class="shop-tag soft">1회 구매</span>' : ''}</div><div class="d">${esc(p.desc)}</div></div>${btn}</div></div>`;
  };

  const visible = IAP_PRODUCTS.filter((p) => !p.seasonal || seasonActive(p.id) || iap.owns(p.id));
  const packs = visible.filter((p) => p.type === 'nonconsumable');
  const gems = visible.filter((p) => p.type === 'consumable');

  const decorRows = Object.entries(DECORATIONS).map(([id, d]) => {
    const has = iap.hasDecor(id);
    if (has) {
      const on = iap.isActive(id);
      return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${d.icon}</div><div class="shop-txt"><div class="t">${esc(d.name)}</div><div class="d">${on ? '농장에 놓여 있어요' : '보관 중'}</div></div><button class="pill" data-toggle="${id}">${on ? '거두기' : '놓기'}</button></div></div>`;
    }
    if (!d.gems) return '';
    const short = iap.gems < d.gems;
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${d.icon}</div><div class="shop-txt"><div class="t">${esc(d.name)}</div><div class="d">${esc(d.desc)}</div></div><button class="pill${short ? ' short' : ''}" data-gem="${id}">${GEM_ICON} ${d.gems}</button></div></div>`;
  }).join('');

  const tabs = `<div class="tabs shop-tabs">${TABS.map(([id, label]) => `<button type="button" data-shoptab="${id}" class="${id === tab ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const head = `<div class="shop-head"><span>${GEM_ICON} 보석 <b>${iap.gems}</b></span>${native ? '<button class="pill" id="shopRestore">🔄 구매 복원</button>' : ''}</div>`;
  let body = '';
  if (tab === 'decor') {
    body = `<p class="muted">장식은 보기용이에요. 하나당 ${GEM_ICON} 40. 가진 장식은 놓거나 거둘 수 있어요.</p><div class="shop-list">${decorRows}</div>`;
  } else if (tab === 'seed') {
    body = `<p class="muted">꽃 시장과 같은 일반 씨앗 5개 묶음이에요. 레벨 제한은 없어요.</p><div class="shop-list">${gemRows(seedOffers(ctx), iap.gems)}</div>`;
  } else if (tab === 'supply') {
    body = `<p class="muted">꽃 시장의 영양제·비료·농약과 같은 5개 묶음이에요.</p><div class="shop-list">${gemRows(supplyOffers(ctx), iap.gems)}</div>`;
  } else if (tab === 'facility') {
    body = `<p class="muted">현금으로 짓는 시설과 같아요. 레벨·선행 시설·최대 개수는 그대로예요.</p><div class="shop-list">${gemRows(facilityOffers(ctx), iap.gems)}</div>`;
  } else {
    body = `${note}
      <h3>🎁 꾸러미</h3><div class="shop-list">${packs.map(card).join('')}</div>
      <h3>${GEM_ICON} 보석</h3><p class="muted">보석으로 꾸미기, 씨앗, 농자재, 시설을 살 수 있어요.</p><div class="shop-list">${gems.map(card).join('')}</div>`;
  }

  return `<div class="shop">
    <h2>🛍️ 상점</h2>
    ${head}
    ${tabs}
    ${body}
    <p class="muted shop-foot">보석은 현금으로도 사는 물건에만 써요. 결제하지 않아도 게임은 똑같이 즐길 수 있어요.</p>
  </div>`;
}

export function bindShop(el, iap, { reopen, notify, onTab, onSpend }) {
  el.querySelectorAll('[data-shoptab]').forEach((b) => (b.onclick = () => onTab?.(b.dataset.shoptab)));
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
  el.querySelectorAll('[data-gem]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.gem;
    if (iap.spendGems(id, DECORATIONS[id].gems)) notify(`${DECORATIONS[id].icon} ${DECORATIONS[id].name}을(를) 받았어요`);
    reopen();
  }));
  el.querySelectorAll('[data-gemspend]').forEach((b) => (b.onclick = () => {
    onSpend?.(b.dataset.gemspend);
  }));
  const r = el.querySelector('#shopRestore');
  if (r) r.onclick = async () => { r.disabled = true; await iap.restore(); reopen(); };
}

export const SHOP_CSS = `
.shop h3 { margin: 14px 0 6px; }
.shop-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.shop-tabs { position: sticky; top: 0; z-index: 1; background: var(--paper); padding: 4px 0 8px; }
.shop-tabs button { min-height: 40px; }
.shop-note { background: #fff6d8; border: 1px solid #ecd58a; border-radius: 10px; padding: 8px 10px; margin: 8px 0; }
.shop-list { display: grid; gap: 8px; }
.shop-row { display: flex; align-items: center; gap: 10px; }
.shop-ic { font-size: 28px; width: 36px; text-align: center; flex: none; }
.shop-txt { flex: 1; min-width: 0; }
.shop-row .pill { flex: none; min-height: 40px; min-width: 84px; }
.shop-row .pill.short { opacity: .55; }
.shop-tag { font-size: 11px; background: #d7263d; color: #fff; border-radius: 6px; padding: 1px 5px; vertical-align: middle; }
.shop-tag.soft { background: #5e8c61; }
.shop-foot { margin-top: 12px; font-size: 12px; }
`;
