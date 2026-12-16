// 인앱 상점 화면 (한국어 · 모바일 터치 우선)
import { IAP_PRODUCTS, DECORATIONS, GEM_ICON, seasonActive } from './iapProducts.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function shopHtml(iap) {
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
  const packs = visible.filter((p) => p.id === 'starter_pack' || p.seasonal);
  const decoPacks = visible.filter((p) => p.id.startsWith('deco_'));
  const gems = visible.filter((p) => p.type === 'consumable');

  const ownedDecor = iap.decorList();
  const decorRows = Object.entries(DECORATIONS).map(([id, d]) => {
    const has = iap.hasDecor(id);
    if (has) {
      const on = iap.isActive(id);
      return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${d.icon}</div><div class="shop-txt"><div class="t">${esc(d.name)}</div><div class="d">${on ? '농장에 놓여 있어요' : '보관 중'}</div></div><button class="pill" data-toggle="${id}">${on ? '거두기' : '놓기'}</button></div></div>`;
    }
    if (!d.gems) return '';
    return `<div class="item shop-item"><div class="shop-row"><div class="shop-ic">${d.icon}</div><div class="shop-txt"><div class="t">${esc(d.name)}</div><div class="d">${esc(d.desc)}</div></div><button class="pill" data-gem="${id}" ${iap.gems >= d.gems ? '' : 'disabled'}>${GEM_ICON} ${d.gems}</button></div></div>`;
  }).join('');

  return `<div class="shop">
    <h2>🛍️ 상점</h2>
    <div class="shop-head"><span>${GEM_ICON} 보석 <b>${iap.gems}</b></span>${native ? '<button class="pill" id="shopRestore">🔄 구매 복원</button>' : ''}</div>
    ${note}
    <h3>🎁 꾸러미</h3><div class="shop-list">${packs.map(card).join('')}</div>
    <h3>🏡 꾸미기</h3><div class="shop-list">${decoPacks.map(card).join('')}</div>
    <h3>${GEM_ICON} 보석</h3><p class="muted">보석은 아래 '내 장식 · 보석 교환'에서 꾸미기 장식으로만 바꿀 수 있어요.</p><div class="shop-list">${gems.map(card).join('')}</div>
    <h3>✨ 내 장식 · 보석 교환</h3><div class="shop-list">${decorRows || '<p class="muted">아직 가진 장식이 없어요.</p>'}</div>
    <p class="muted shop-foot">모든 상품은 꾸미기와 편의용이에요. 결제하지 않아도 게임은 똑같이 즐길 수 있어요.${ownedDecor.length ? '' : ''}</p>
  </div>`;
}

export function bindShop(el, iap, { reopen, notify }) {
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
  const r = el.querySelector('#shopRestore');
  if (r) r.onclick = async () => { r.disabled = true; await iap.restore(); reopen(); };
}

export const SHOP_CSS = `
.shop h3 { margin: 14px 0 6px; }
.shop-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.shop-note { background: #fff6d8; border: 1px solid #ecd58a; border-radius: 10px; padding: 8px 10px; margin: 8px 0; }
.shop-list { display: grid; gap: 8px; }
.shop-row { display: flex; align-items: center; gap: 10px; }
.shop-ic { font-size: 28px; width: 36px; text-align: center; flex: none; }
.shop-txt { flex: 1; min-width: 0; }
.shop-row .pill { flex: none; min-height: 40px; min-width: 84px; }
.shop-tag { font-size: 11px; background: #d7263d; color: #fff; border-radius: 6px; padding: 1px 5px; vertical-align: middle; }
.shop-tag.soft { background: #5e8c61; }
.shop-foot { margin-top: 12px; font-size: 12px; }
`;
