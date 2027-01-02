// 추천인 링크: HUD 버튼, 초대 화면, 새 농장 환영 보상, 안드로이드 설치 리퍼러
import { Capacitor, registerPlugin } from '@capacitor/core';
import { __t } from './i18n/index.js';
import {
  parseReferralCode, captureReferralFromSearch, webReferralUrl, playReferralUrl,
  referralShareMessageKo, canRedeemReferral, canEnterReferralCode, applyFriendWelcome,
  normalizeReferralSave, emptyReferralSave, referralProgressSummary, canClaimReferrerReward,
  REFERRAL_COSMETIC_ID, REFERRAL_MAX_FRIENDS,
} from './referralCore.js';
import {
  referralEnabled, referralBackendMode, ensureReferralProfile, loadReferralProfile,
  loadFriendLevels, redeemReferralCode, writeReferralProgress, claimReferrerReward,
  readPendingCode, writePendingCode, readCachedCode, myRedemption,
} from './referralBackend.js';
import { grantCosmetic } from './character.js';
import { publicShareOrigin } from './farmShareBackend.js';

const InstallReferrer = registerPlugin('InstallReferrer', {
  web: () => ({
    async getReferrer() { return { ok: false, referrer: '' }; },
  }),
});

const CSS = `
#btnReferral { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: calc(368px + env(safe-area-inset-bottom));
  z-index: 22; min-height: 44px; min-width: 44px; padding: 8px 12px; font-size: 14px; pointer-events: auto;
  background: var(--paper, #fff8ec); border: 2px solid var(--line, #d9c3a0); border-radius: 99px; box-shadow: 0 4px 0 #0002; }
@media (min-width: 641px) { #btnReferral { bottom: 146px; } }
.ref-card { display: grid; gap: 10px; }
.ref-code { font-size: 28px; letter-spacing: 0.12em; text-align: center; font-weight: 700; }
.ref-link { word-break: break-all; font-size: 13px; background: #fff; border: 2px solid var(--line); border-radius: 10px; padding: 8px 10px; }
.ref-progress { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.ref-progress div { background: var(--paper2, #fff3d6); border-radius: 12px; padding: 8px; text-align: center; }
.ref-progress b { display: block; font-size: 18px; }
.ref-friends { display: grid; gap: 8px; }
.ref-friend { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; border: 2px solid var(--line); border-radius: 12px; padding: 8px 10px; }
.ref-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.ref-actions .btn, .ref-friend .pill, .ref-enter button { min-height: 44px; }
.ref-enter { display: grid; gap: 8px; }
.ref-enter input { width: 100%; min-height: 44px; font: inherit; padding: 8px 10px; border-radius: 10px; border: 2px solid var(--line); }
.ref-welcome { text-align: center; display: grid; gap: 10px; }
.ref-welcome .big { font-size: 22px; }
`;

const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const cancelled = (e) => e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || '')));

function injectCss() {
  if (document.getElementById('referralCss')) return;
  const st = document.createElement('style');
  st.id = 'referralCss';
  st.textContent = CSS;
  document.head.appendChild(st);
}

function injectButton(open) {
  const hud = document.getElementById('hud');
  if (!hud) return;
  if (!referralEnabled()) {
    hud.querySelector('#btnReferral')?.remove();
    return;
  }
  if (hud.querySelector('#btnReferral')) return;
  const b = document.createElement('button');
  b.id = 'btnReferral';
  b.className = 'pill';
  b.type = 'button';
  b.title = '친구 초대';
  b.textContent = '🤝 친구 초대';
  hud.appendChild(b);
  b.onclick = () => open();
}

async function nativeReferrerCode() {
  if (!isNative()) return '';
  try {
    const res = await InstallReferrer.getReferrer();
    return parseReferralCode(res && res.referrer);
  } catch {
    return '';
  }
}

async function shareInvite(ctx, code) {
  const origin = publicShareOrigin();
  const webUrl = webReferralUrl(code, origin);
  const playUrl = playReferralUrl(code);
  const text = referralShareMessageKo(code, { webUrl, playUrl });
  const title = __t('꽃길농장');
  try {
    if (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.Share) {
      await window.Capacitor.Plugins.Share.share({ title, text, url: isNative() ? playUrl : webUrl, dialogTitle: title });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url: webUrl });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(webUrl);
      ctx.toast(__t('링크를 복사했어요'));
      return;
    }
    ctx.toast(__t('링크를 길게 눌러 복사해 주세요'));
  } catch (e) {
    if (cancelled(e)) return;
    try {
      await navigator.clipboard.writeText(webUrl);
      ctx.toast(__t('링크를 복사했어요'));
    } catch {
      ctx.toast(__t('링크를 길게 눌러 복사해 주세요'));
    }
  }
}

function welcomeHtml() {
  return `<div class="ref-welcome">
    <h2>친구가 초대해 주었어요</h2>
    <p class="big">시작 지원금 100만 원과<br>꽃길 친구 앞치마를 받았어요.</p>
    <p class="muted">앞치마는 보기용이에요. 꾸미기에서 입을 수 있어요. 게임 속 돈은 현금으로 바꿀 수 없어요.</p>
    <button type="button" class="btn" id="refWelcomeOk">농장 둘러보기</button>
  </div>`;
}

function inviteHtml({ code, webUrl, summary, friends, canEnter, enterHint }) {
  const friendRows = friends.map((f) => {
    const label = f.claimed ? '받음' : f.ready ? '받기' : (f.level >= 5 ? 'Lv.5 달성' : `Lv.${f.level}`);
    const btn = f.ready
      ? `<button type="button" class="pill" data-claim="${f.uid}">100만 원 + 보석 10</button>`
      : `<button type="button" class="pill" disabled>${label}</button>`;
    return `<div class="ref-friend"><div>친구 ${f.n} · ${f.level >= 5 ? 'Lv.5 달성' : `Lv.${f.level}`}</div>${btn}</div>`;
  }).join('') || '<p class="muted">아직 초대로 들어온 친구가 없어요.</p>';
  const enter = canEnter ? `<div class="ref-enter">
      <label>추천 코드 입력 <input id="refCodeInput" maxlength="12" placeholder="예: KKATG2" autocomplete="off"></label>
      <button type="button" class="btn" id="refRedeemBtn">코드로 시작 지원 받기</button>
      <p class="muted">${enterHint}</p>
    </div>` : '';
  return `<div class="ref-card">
    <h2>친구 초대</h2>
    <p class="muted">친구가 이 링크로 새 농장을 시작하면 친구는 100만 원과 꽃길 친구 앞치마를 받아요. 친구가 Lv.5가 되면 나는 100만 원과 보석 10개를 받을 수 있어요. 최대 ${REFERRAL_MAX_FRIENDS}명까지예요.</p>
    <div class="ref-code">${code}</div>
    <div class="ref-link" id="refWebLink">${webUrl}</div>
    <div class="ref-actions">
      <button type="button" class="btn" id="refShareBtn">초대 보내기</button>
      <button type="button" class="btn alt" id="refCopyBtn">링크 복사</button>
    </div>
    <div class="ref-progress">
      <div><b>${summary.joined}</b>친구 참여<br><small>최대 ${summary.max}</small></div>
      <div><b>${summary.reached}</b>Lv.5 달성</div>
      <div><b>${summary.claimed}</b>보상 받음</div>
    </div>
    <h3>초대한 친구</h3>
    <div class="ref-friends">${friendRows}</div>
    ${enter}
    <p class="muted">평점이나 리뷰와는 관계없는 게임 속 선물이에요. 현금으로 바꿀 수 없어요.</p>
  </div>`;
}

export function setupReferral(ctx) {
  injectCss();
  const state = () => ctx.getState();
  const saveRef = () => {
    const S = state();
    S.referral = normalizeReferralSave(S.referral);
    return S.referral;
  };

  const pendingFromUrl = captureReferralFromSearch(typeof location !== 'undefined' ? location.search : '');
  if (pendingFromUrl) writePendingCode(pendingFromUrl);

  async function grantWelcome(code) {
    const S = state();
    const applied = applyFriendWelcome(S, saveRef());
    if (!applied.ok) return false;
    S.gold = applied.state.gold;
    S.referral = applied.referral;
    S.referral.referrerCode = code || S.referral.referrerCode;
    const granted = grantCosmetic(S.character, REFERRAL_COSMETIC_ID);
    if (granted.ok) S.character = granted.character;
    ctx.refreshLook?.();
    ctx.updateHud?.();
    ctx.save?.();
    ctx.openPanel(welcomeHtml(), (el) => {
      const ok = el.querySelector('#refWelcomeOk');
      if (ok) ok.onclick = () => ctx.closePanel();
    });
    return true;
  }

  async function tryRedeem(code, { silent } = {}) {
    const c = parseReferralCode(code);
    if (!c) {
      if (!silent) ctx.toast('추천 코드를 다시 확인해 주세요');
      return false;
    }
    const S = state();
    const gate = canRedeemReferral(S, saveRef());
    const manual = canEnterReferralCode(S, saveRef());
    if (silent && !gate.ok) return false;
    if (!silent && !gate.ok && !manual.ok) {
      if (gate.reason === 'already' || manual.reason === 'already') ctx.toast('이미 추천 보상을 받았어요');
      else ctx.toast('이미 키우던 농장에는 추천 보상을 받을 수 없어요');
      return false;
    }
    if (!referralEnabled()) {
      if (!silent) ctx.toast('지금은 추천 기능을 쓸 수 없어요');
      return false;
    }
    try {
      const mine = await ensureReferralProfile();
      if (mine && mine.code === c) {
        if (!silent) ctx.toast('내 추천 코드는 쓸 수 없어요');
        return false;
      }
      await redeemReferralCode(c);
      writePendingCode('');
      await grantWelcome(c);
      return true;
    } catch (e) {
      const msg = String(e && e.message || '');
      if (!silent) {
        if (msg === 'self') ctx.toast('내 추천 코드는 쓸 수 없어요');
        else if (msg === 'already') ctx.toast('이 기기에서는 추천 보상을 이미 받았어요');
        else if (msg === 'missing') ctx.toast('없는 추천 코드예요');
        else ctx.toast('추천 코드를 확인하지 못했어요. 잠시 뒤 다시 해 주세요');
      }
      return false;
    }
  }

  async function syncProgress() {
    if (!referralEnabled()) return;
    try {
      const red = await myRedemption();
      if (red) await writeReferralProgress(state().level || 1);
    } catch { /* 진행 기록 실패는 플레이를 막지 않음 */ }
  }

  async function openInvite() {
    if (!referralEnabled()) {
      ctx.toast('추천 기능은 공유 서버가 연결된 뒤에 쓸 수 있어요');
      return;
    }
    let profile;
    try {
      profile = await ensureReferralProfile();
    } catch {
      ctx.toast('초대 정보를 불러오지 못했어요. 잠시 뒤 다시 해 주세요');
      return;
    }
    const levels = await loadFriendLevels(profile);
    const summary = referralProgressSummary(profile, levels);
    const friends = (profile.credited || []).slice(0, REFERRAL_MAX_FRIENDS).map((uid, i) => {
      const level = levels[uid] || 1;
      const claimed = (profile.claimed || []).includes(uid);
      const ready = canClaimReferrerReward(profile, uid, level).ok;
      return { uid, n: i + 1, level, claimed, ready };
    });
    const origin = publicShareOrigin();
    const webUrl = webReferralUrl(profile.code, origin);
    const enter = canEnterReferralCode(state(), saveRef());
    ctx.openPanel(inviteHtml({
      code: profile.code,
      webUrl,
      summary,
      friends,
      canEnter: enter.ok,
      enterHint: '새 농장을 시작한 뒤 며칠 안에만 넣을 수 있어요.',
    }), (el) => {
      el.querySelector('#refShareBtn').onclick = () => shareInvite(ctx, profile.code);
      el.querySelector('#refCopyBtn').onclick = async () => {
        try { await navigator.clipboard.writeText(webUrl); ctx.toast('링크를 복사했어요'); }
        catch { ctx.toast('링크를 길게 눌러 복사해 주세요'); }
      };
      el.querySelectorAll('[data-claim]').forEach((b) => {
        b.onclick = async () => {
          const uid = b.dataset.claim;
          try {
            await claimReferrerReward(uid);
            const S = state();
            S.gold += 1000000;
            ctx.grantGems?.(10);
            S.referral = normalizeReferralSave(S.referral);
            S.referral.claimedFriends[uid] = true;
            ctx.updateHud?.();
            ctx.save?.();
            ctx.toast('친구 초대 보상으로 100만 원과 보석 10개를 받았어요');
            openInvite();
          } catch {
            ctx.toast('아직 받을 수 없어요. 친구가 Lv.5가 되면 받을 수 있어요');
          }
        };
      });
      const redeemBtn = el.querySelector('#refRedeemBtn');
      if (redeemBtn) {
        redeemBtn.onclick = () => {
          const input = el.querySelector('#refCodeInput');
          tryRedeem(input && input.value);
        };
      }
    });
  }

  const open = () => openInvite();
  injectButton(open);
  const hud = document.getElementById('hud');
  if (hud) new MutationObserver(() => injectButton(open)).observe(hud, { attributes: true, childList: true, subtree: true });

  (async () => {
    const fromInstall = await nativeReferrerCode();
    if (fromInstall && !readPendingCode()) writePendingCode(fromInstall);
    if (referralEnabled()) {
      try { await ensureReferralProfile(); } catch { /* 코드 준비 실패해도 게임은 계속 */ }
      await syncProgress();
      const pending = readPendingCode();
      if (pending && !canEnterReferralCode(state(), saveRef()).ok && !canRedeemReferral(state(), saveRef()).ok) {
        writePendingCode('');
      }
    }
  })();

  const tryPendingRedeem = () => {
    if (!referralEnabled()) return;
    const home = document.getElementById('home');
    if (home && !home.hidden) return;
    if (ctx.naming?.()) return;
    const pending = readPendingCode();
    if (!pending) return;
    if (!canRedeemReferral(state(), saveRef()).ok) return;
    tryRedeem(pending, { silent: true });
  };
  setInterval(() => { syncProgress(); tryPendingRedeem(); }, 1200);
  setTimeout(tryPendingRedeem, 900);
  window.__referral = { open, tryRedeem, tryPending: tryPendingRedeem, readCachedCode, mode: referralBackendMode };
}
