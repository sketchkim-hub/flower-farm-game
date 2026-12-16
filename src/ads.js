// 광고 수익화 계층
//
// - 웹(GitHub Pages)에서는 '데모 광고'(5초 오버레이)로 흐름만 보여 줍니다.
// - Capacitor 로 앱을 감싸고 @capacitor-community/admob 플러그인을 넣으면 같은 호출이 AdMob 광고로 바뀝니다.
//   (아래 광고 단위 ID 는 Google 공식 테스트 ID. 출시 전 본인 ID 로 교체)
//
// 원칙: 보상형은 언제나 '선택'(opt-in). 전면 광고는 하루가 바뀔 때만, 첫 이틀은 없음, 빈도 제한.
//       '광고 제거' 구매자는 전면·배너가 사라지지만 보상형은 계속 고를 수 있음.

import { Capacitor } from '@capacitor/core';
import { AdMob, BannerAdPosition } from '@capacitor-community/admob';
import { TONIC_ICON } from './data.js';
import { AD_CONFIG, ADSENSE } from './adConfig.js';
import { CG, cg } from './crazygames.js';
import { store } from './storage.js';

const AD_UNITS = AD_CONFIG;
const STEAM = typeof __STEAM__ !== 'undefined' && __STEAM__;
// CrazyGames 판: SDK 광고만 (애드센스·AdMob·데모 광고 없음). 광고를 못 쓰면 보상형 버튼 자체를 숨김

// 보상형 광고 배치: 하루 상한
export const REWARDED = {
  doubleSale: { label: '판매 수익 2배', icon: '💰', cap: 5 },
  morningGift: { label: '아침 선물 (씨앗 꾸러미)', icon: '🎁', cap: 1 },
  stamina: { label: '체력 +50', icon: '⚡', cap: 3 },
  revive: { label: '시든 꽃 되살리기', icon: '🌱', cap: 3 },
  forecast: { label: '내일 경매 시세 미리 보기', icon: '📈', cap: 2 },
  refreshOrders: { label: '주문 새로 받기', icon: '📋', cap: 2 },
  growBoost: { label: '영양제 5병', icon: TONIC_ICON, cap: 1 },
  skillReset: { label: '액티브 스킬 다시 쓰기', icon: '🔄', cap: 2 },
  coopCheer: { label: '작목반 응원 (+공동 목표)', icon: '📣', cap: 5 },
};

const KEY = 'flowerfarm-ads-v1';

export function createAds({ getDay, onReward, onAdStart, onAdEnd }) {
  let st = { counts: {}, day: -1, removeAds: false, lastInterstitialDay: -99, interstitialCount: 0, totalRewarded: 0 };
  try { Object.assign(st, JSON.parse(store.getItem(KEY) || '{}')); } catch { /* 저장소 없음 */ }
  const save = () => { try { store.setItem(KEY, JSON.stringify(st)); } catch { /* 저장 불가 */ } };
  const roll = () => { if (st.day !== getDay()) { st.day = getDay(); st.counts = {}; save(); } };

  // 안드로이드 앱(Capacitor)에서만 AdMob, 웹에서는 데모 광고
  const admob = () => (!CG && Capacitor.isNativePlatform() ? AdMob : null);
  let admobReady = false;
  async function initAdmob() {
    const A = admob();
    if (!A || admobReady) return;
    try { await A.initialize({ initializeForTesting: AD_CONFIG.testing }); admobReady = true; } catch (e) { console.warn('AdMob init', e); }
  }
  initAdmob();

  // 웹: 애드센스 (게시자 ID가 있을 때만 불러옴). H5 게임 광고는 adBreak() 로 전면·보상형을 요청
  const webAds = !STEAM && !CG && !Capacitor.isNativePlatform() && !!ADSENSE.client;
  const h5 = webAds && ADSENSE.h5Games;
  if (webAds) {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = (o) => window.adsbygoogle.push(o);
    const sc = document.createElement('script');
    sc.async = true;
    sc.crossOrigin = 'anonymous';
    sc.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE.client}`;
    if (ADSENSE.test) sc.dataset.adbreakTest = 'on';
    if (h5) sc.dataset.adFrequencyHint = '120s';
    document.head.append(sc);
    if (h5) window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }
  // H5 게임 광고 한 번: 보상형은 끝까지 봐야 true
  function h5Break(type, name) {
    return new Promise((resolve) => {
      let viewed = false;
      const o = { type, name, adBreakDone: () => resolve(type === 'reward' ? viewed : true) };
      if (type === 'reward') {
        o.beforeReward = (showAdFn) => showAdFn();
        o.adViewed = () => { viewed = true; };
        o.adDismissed = () => { viewed = false; };
      }
      try { window.adBreak(o); } catch { resolve(false); }
    });
  }

  function remaining(id) {
    if (STEAM) return 0;   // Steam 판: 광고 없음
    if (CG && !cg.adsEnabled) return 0;   // CrazyGames 판: SDK 광고를 못 쓰면(Basic Launch 등) 없음
    roll();
    return REWARDED[id].cap - (st.counts[id] || 0);
  }

  // 데모 광고: 끝까지 보면 보상, 중간에 닫으면 보상 없음 (실제 보상형 광고와 같은 규칙)
  function demoAd(kind, label) {
    return new Promise((resolve) => {
      const secs = kind === 'interstitial' ? 3 : 5;
      const el = document.createElement('div');
      el.className = 'ad-overlay';
      el.innerHTML = `<div class="ad-box">
        <div class="ad-tag">AD · 데모</div>
        <div class="ad-art">🌷🌹🌻</div>
        <div class="ad-title">${kind === 'interstitial' ? '광고' : '보상형 광고'}</div>
        <div class="ad-sub">${label ? `보상: ${label}` : '잠시 후 계속됩니다'}</div>
        <div class="ad-note">실제 앱에서는 이 자리에 AdMob ${kind === 'interstitial' ? '전면' : '보상형'} 광고가 재생됩니다.</div>
        <div class="bar"><i></i></div>
        <div class="row"><button class="btn alt" data-close>${kind === 'interstitial' ? '닫기' : '닫기 (보상 없음)'}</button><button class="btn" data-claim disabled>${secs}초</button></div>
      </div>`;
      document.body.append(el);
      const bar = el.querySelector('.bar i'), claim = el.querySelector('[data-claim]');
      let t = 0;
      const iv = setInterval(() => {
        t += 0.1;
        bar.style.width = `${Math.min(100, (t / secs) * 100)}%`;
        if (t >= secs) {
          clearInterval(iv);
          claim.disabled = false;
          claim.textContent = kind === 'interstitial' ? '계속하기' : '보상 받기';
        } else claim.textContent = `${Math.ceil(secs - t)}초`;
      }, 100);
      const done = (ok) => { clearInterval(iv); el.remove(); resolve(ok); };
      el.querySelector('[data-close]').onclick = () => done(kind === 'interstitial');
      claim.onclick = () => done(true);
    });
  }

  async function showRewarded(id) {
    if (remaining(id) <= 0) return false;
    let ok = false;
    const A = admob();
    if (CG) {
      ok = await cg.requestAd('rewarded', { onStart: onAdStart, onEnd: onAdEnd });
      if (!ok) noFill();
    } else if (A && admobReady) {
      try {
        await A.prepareRewardVideoAd({ adId: AD_UNITS.rewarded, isTesting: AD_CONFIG.testing });
        const r = await A.showRewardVideoAd();
        ok = !!r;
      } catch (e) { console.warn('rewarded', e); ok = false; }
    } else if (h5) {
      ok = await h5Break('reward', id);
      if (!ok) noFill();
    } else {
      ok = await demoAd('rewarded', REWARDED[id].label);
    }
    if (ok) {
      st.counts[id] = (st.counts[id] || 0) + 1;
      st.totalRewarded++;
      save();
      onReward && onReward(id);
    }
    return ok;
  }

  // 전면 광고: 잠자기(하루 전환)에서만. 3일차부터, 이틀에 한 번
  async function maybeInterstitial() {
    if (STEAM || (CG && !cg.adsEnabled)) return;
    const day = getDay();
    if (st.removeAds || day < 3 || day - st.lastInterstitialDay < 2) return;
    st.lastInterstitialDay = day;
    st.interstitialCount++;
    save();
    const A = admob();
    if (CG) {
      await cg.requestAd('midgame', { onStart: onAdStart, onEnd: onAdEnd });
    } else if (A && admobReady) {
      try {
        await A.prepareInterstitial({ adId: AD_UNITS.interstitial, isTesting: AD_CONFIG.testing });
        await A.showInterstitial();
      } catch (e) { console.warn('interstitial', e); }
    } else if (h5) {
      await h5Break('next', 'day-change');
    } else if (!webAds) {
      await demoAd('interstitial');
    }
  }

  // 실제 광고가 준비되지 않았을 때 (보상은 주지 않음)
  function noFill() {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = '📺 지금은 볼 수 있는 광고가 없어요. 잠시 뒤에 다시 눌러 주세요';
    document.getElementById('toasts')?.append(el);
    setTimeout(() => el.remove(), 2600);
  }
  // 웹 배너 (시장 창 아래): 애드센스 광고 단위가 있으면 실제 배너, 없으면 자리 표시 (앱은 AdMob 배너를 따로 띄움)
  function bannerHtml() {
    if (st.removeAds || STEAM || CG) return '';
    if (admob()) return '';
    if (webAds && ADSENSE.bannerSlot) return `<div class="ad-banner real"><span class="ad-label">광고</span><ins class="adsbygoogle" style="display:inline-block;width:320px;height:50px" data-ad-client="${ADSENSE.client}" data-ad-slot="${ADSENSE.bannerSlot}"${ADSENSE.test ? ' data-adtest="on"' : ''}></ins></div>`;
    return webAds ? '' : '<div class="ad-banner">광고 배너 자리 (320×50) · 시장 창에서만 표시</div>';
  }
  function fillBanner(root) {
    const ins = root && root.querySelector('ins.adsbygoogle:not([data-adsbygoogle-status])');
    if (ins) try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* 광고 차단 등 */ }
  }

  // 배너: 시장 창 아래쪽에만 (플레이 화면은 가리지 않음)
  async function banner(show) {
    const A = admob();
    if (!A || !admobReady) return;
    try {
      if (show && !st.removeAds) await A.showBanner({ adId: AD_UNITS.banner, position: BannerAdPosition.BOTTOM_CENTER, isTesting: AD_CONFIG.testing });
      else await A.hideBanner();
    } catch (e) { console.warn('banner', e); }
  }

  return {
    showRewarded, maybeInterstitial, banner, remaining, bannerHtml, fillBanner,
    get removeAds() { return st.removeAds; },
    set removeAds(v) { st.removeAds = v; save(); },
    get stats() { return { ...st }; },
    isNative: () => !!admob(),
    // 보상형 광고 버튼을 보여 줄지 (Steam: 없음, CrazyGames: SDK 광고를 쓸 수 있을 때만)
    enabled: () => !STEAM && (!CG || cg.adsEnabled),
  };
}
