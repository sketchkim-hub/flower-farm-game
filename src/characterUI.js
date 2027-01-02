// 주인 캐릭터 꾸미기 창: 미리보기, 이름, 칸마다 입히기·벗기
import { GEM_ICON } from './iapProducts.js';
import {
  CHAR_SLOTS, COSMETICS, cosmeticDesc, cosmeticOffers, isOwned, lookOf, playLockText,
} from './character.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function customizeHtml(state, ctx, slot = 'hat') {
  const look = lookOf(state.character);
  const offers = cosmeticOffers(ctx).filter((o) => o.slot === slot);
  const tabs = CHAR_SLOTS.map(([id, label]) => `<button type="button" data-slot="${id}" class="${id === slot ? 'on' : ''}">${label}</button>`).join('');
  const cards = offers.map((o) => {
    const worn = look[o.slot] === o.id;
    const owned = isOwned(o.id, ctx);
    let action = '';
    if (worn) action = `<button type="button" class="pill" data-unequip="${esc(o.slot)}">벗기</button>`;
    else if (owned) action = `<button type="button" class="pill char-wear" data-equip="${esc(o.id)}">입히기</button>`;
    else if (o.unlock === 'gems') action = `<button type="button" class="pill gem" data-buycos="${esc(o.id)}">${GEM_ICON} ${o.gems}</button>`;
    else if (o.unlock === 'play') action = `<button type="button" class="pill" disabled>${esc(playLockText(COSMETICS[o.id]))}</button>`;
    else if (o.unlock === 'referral') action = '<button type="button" class="pill" disabled>친구 초대</button>';
    else action = '<button type="button" class="pill" disabled>꾸러미 전용</button>';
    const mark = worn ? ' · 입는 중' : owned ? ' · 보유' : o.unlock === 'gems' ? ` · ${GEM_ICON} ${o.gems}` : ` · ${esc(o.reason)}`;
    const desc = cosmeticDesc(o.id, state.playerName || '하나');
    return `<div class="item char-item${worn ? ' worn' : ''}${owned ? '' : ' locked'}"><div class="shop-ic">${o.icon}</div><div class="shop-txt"><div class="t">${esc(o.name)}</div><div class="d">${esc(desc)}${mark}</div></div>${action}</div>`;
  }).join('');
  return `<div class="char-custom">
    <h2>주인 캐릭터 꾸미기</h2>
    <p class="muted">옷과 모자는 보기용이에요. 수확이나 성장에는 영향이 없어요.</p>
    <div class="char-preview-wrap"><canvas id="charPreview" width="220" height="260" aria-label="캐릭터 미리보기"></canvas></div>
    <label class="char-name">캐릭터 이름 <input id="charName" maxlength="8" value="${esc(state.playerName || '하나')}" autocomplete="off"></label>
    <div class="tabs char-slots">${tabs}</div>
    <div class="char-list">${cards}</div>
    <div class="char-actions">
      <button type="button" class="btn" id="charShop">상점에서 옷 보기</button>
      <button type="button" class="btn alt" id="charReset">기본 옷으로</button>
    </div>
  </div>`;
}

export function bindCustomize(el, handlers) {
  el.querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => handlers.onSlot?.(b.dataset.slot)));
  el.querySelectorAll('[data-equip]').forEach((b) => (b.onclick = () => handlers.onEquip?.(b.dataset.equip)));
  el.querySelectorAll('[data-unequip]').forEach((b) => (b.onclick = () => handlers.onUnequip?.(b.dataset.unequip)));
  el.querySelectorAll('[data-buycos]').forEach((b) => (b.onclick = () => handlers.onBuy?.(b.dataset.buycos)));
  const name = el.querySelector('#charName');
  if (name) name.onchange = () => handlers.onName?.(name.value);
  const shop = el.querySelector('#charShop');
  if (shop) shop.onclick = () => handlers.onShop?.();
  const reset = el.querySelector('#charReset');
  if (reset) reset.onclick = () => handlers.onReset?.();
  handlers.onPreview?.(el.querySelector('#charPreview'));
}

export const CHAR_CSS = `
.char-custom h2 { margin-bottom: 4px; }
.char-preview-wrap { display: grid; place-items: center; background: linear-gradient(#d7f0ff, #eef7d8); border: 2px solid var(--line); border-radius: 16px; margin: 8px 0 10px; }
#charPreview { width: min(240px, 70vw); height: 260px; display: block; }
.char-name { display: grid; gap: 4px; font-weight: 700; margin: 6px 0 8px; }
.char-name input { width: 100%; font: inherit; padding: 10px 12px; min-height: 44px; border-radius: 10px; border: 2px solid var(--line); }
.char-slots { position: sticky; top: 0; z-index: 1; background: var(--paper); padding: 4px 0 8px; }
.char-slots button { min-height: 44px; min-width: 44px; padding: 8px 12px; }
.char-list { display: grid; gap: 8px; }
.char-item { display: grid; grid-template-columns: 36px 1fr auto; gap: 8px; align-items: center; }
.char-item .d { word-break: keep-all; }
.char-item.worn { border-color: var(--pink); background: #ffe9ee; }
.char-item.locked { opacity: .78; }
.char-item .pill, .char-actions .btn { min-height: 44px; min-width: 72px; padding: 8px 12px; }
.char-item .pill.gem { background: #f3e9ff; border: 1px solid #8a6cc9; color: #4c2f78; }
.char-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.char-actions .btn { flex: 1 1 140px; }
#btnLook { min-height: 32px; }
@media (pointer: coarse), (max-width: 640px) {
  #btnLook { min-height: 44px; min-width: 44px; }
}
`;
