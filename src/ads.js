// 광고 수익화 계층
//
// - 웹(GitHub Pages)에서는 '데모 광고'(5초 오버레이)로 흐름만 보여 줍니다.
// - Capacitor 안드로이드 앱에서는 @capacitor-community/admob 플러그인으로 AdMob 보상형 광고를 보여 줍니다.
//   안드로이드 앱은 보상형만 사용합니다(전면·배너 없음). 광고 ID 는 src/adConfig.js.
//
// 원칙: 보상형은 언제나 '선택'(opt-in). 보상은 광고를 끝까지 봤을 때(onRewardedVideoAdReward)만.
//       광고를 불러오지 못하면 보상 없이 '지금은 볼 수 없음'만 알리고, 앱은 계속 동작.
//       '광고 제거' 구매자는 전면·배너가 사라지지만 보상형은 계속 고를 수 있음.

import { Capacitor } from '@capacitor/core';
import { AdMob, RewardAdPluginEvents } from '@capacitor-community/admob';
import { TONIC_ICON } from './data.js';
import { AD_CONFIG, ADSENSE } from './adConfig.js';
import { runWithAdAudio } from './adAudio.js';

const AD_UNITS = AD_CONFIG;
const STEAM = typeof __STEAM__ !== 'undefined' && __STEAM__;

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

const withTimeout = (p, ms, label) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`${label} timeout`)), ms);
  p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});

export function createAds({ getDay, onReward, audio } = {}) {
  let st = { counts: {}, day: -1, removeAds: false, lastInterstitialDay: -99, interstitialCount: 0, totalRewarded: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 저장소 없음 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 저장 불가 */ } };
  const roll = () => { if (st.day !== getDay()) { st.day = getDay(); st.counts = {}; save(); } };

  // 안드로이드 앱(Capacitor)에서만 AdMob, 웹에서는 데모 광고
  const admob = () => (Capacitor.isNativePlatform() ? AdMob : null);

  // ── 네이티브: UMP 동의 → AdMob 초기화 ──
  let admobReady = false;     // 동의 확인 + SDK 초기화 완료
  let canRequestAds = false;  // UMP 가 광고 요청을 허용했는지
  let preparing = null;
  async function prepareAdmob() {
    const A = admob();
    if (!A) return false;
    if (admobReady) return canRequestAds;
    if (preparing) return preparing;
    preparing = (async () => {
      try {
        // 1) 동의 정보 요청 (매 실행마다)
        let info = null;
        try { info = await withTimeout(A.requestConsentInfo(), 15000, 'consent'); } catch (e) { console.warn('UMP consent info', e); }
        // 2) 동의가 필요하면 Google 동의 양식 표시 (필요한 경우에만 뜸)
        if (info && (info.isConsentFormAvailable || info.status === 'REQUIRED')) {
          try {
            info = { ...info, ...(await runWithAdAudio(audio, () => A.showConsentForm())) };
          } catch (e) { console.warn('UMP consent form', e); }
        }
        // 동의 정보를 못 받았으면(네트워크 등) 이전 실행에서 저장된 동의로 광고를 요청해 봄.
        // 동의가 꼭 필요한데 받지 못했다면 SDK 가 광고를 돌려주지 않으므로 '볼 수 없음'으로 처리됨.
        canRequestAds = info ? info.canRequestAds !== false : true;
        // 3) 동의 절차 뒤에 SDK 초기화
        await withTimeout(A.initialize({ initializeForTesting: AD_CONFIG.testing }), 20000, 'init');
        admobReady = true;
        return canRequestAds;
      } catch (e) {
        console.warn('AdMob init', e);
        return false;
      } finally {
        preparing = null;
      }
    })();
    return preparing;
  }
  if (admob()) prepareAdmob();

  // 네이티브 보상형: 끝까지 봤을 때(Rewarded 이벤트)만 true
  // 결과: 'rewarded' | 'skipped'(중간에 닫음) | 'unavailable'(불러오기·표시 실패, 동의 없음)
  async function nativeRewarded(A) {
    const ready = await prepareAdmob();
    if (!ready) return 'unavailable';
    let earned = false;
    const handles = [];
    let resolveEnd;
    const end = new Promise((r) => { resolveEnd = r; });
    let ended = false;
    const finish = (why) => { if (!ended) { ended = true; resolveEnd(why); } };
    try {
      handles.push(await A.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true; }));
      try {
        await withTimeout(A.prepareRewardVideoAd({ adId: AD_UNITS.rewarded, isTesting: AD_CONFIG.testing }), 30000, 'load');
      } catch (e) {
        console.warn('rewarded load', e);
        return 'unavailable';
      }
      // 광고 화면이 뜨기 직전에 게임 소리를 끊고, 닫힘·실패·예외에서 되돌린다.
      return await runWithAdAudio(audio, async (session) => {
        handles.push(await A.addListener(RewardAdPluginEvents.Showed, () => session.ensurePaused()));
        // 닫힌 뒤 보상 이벤트가 조금 늦게 올 수 있어 잠깐 기다렸다가 판단
        handles.push(await A.addListener(RewardAdPluginEvents.Dismissed, () => {
          session.release();
          setTimeout(() => finish('dismissed'), 400);
        }));
        handles.push(await A.addListener(RewardAdPluginEvents.FailedToShow, () => {
          session.release();
          finish('failed');
        }));
        // showRewardVideoAd 는 보상을 받을 때 resolve 되고, 중간에 닫으면 끝나지 않으므로 기다리지 않음
        A.showRewardVideoAd().then(() => { earned = true; }, (e) => { console.warn('rewarded show', e); finish('failed'); });
        const why = await end;
        if (why === 'failed' && !earned) return 'unavailable';
        return earned ? 'rewarded' : 'skipped';
      });
    } catch (e) {
      console.warn('rewarded', e);
      return earned ? 'rewarded' : 'unavailable';
    } finally {
      for (const h of handles) { try { await h.remove(); } catch { /* 무시 */ } }
    }
  }

  // 웹: 애드센스 (게시자 ID가 있을 때만 불러옴). H5 게임 광고는 adBreak() 로 전면·보상형을 요청
  const webAds = !STEAM && !Capacitor.isNativePlatform() && !!ADSENSE.client;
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
    return runWithAdAudio(audio, () => new Promise((resolve) => {
      let viewed = false;
      const o = { type, name, adBreakDone: () => resolve(type === 'reward' ? viewed : true) };
      if (type === 'reward') {
        o.beforeReward = (showAdFn) => showAdFn();
        o.adViewed = () => { viewed = true; };
        o.adDismissed = () => { viewed = false; };
      }
      try { window.adBreak(o); } catch { resolve(false); }
    }));
  }

  function remaining(id) {
    if (STEAM) return 0;   // Steam 판: 광고 없음
    roll();
    return REWARDED[id].cap - (st.counts[id] || 0);
  }

  // 데모 광고: 끝까지 보면 보상, 중간에 닫으면 보상 없음 (실제 보상형 광고와 같은 규칙)
  function demoAd(kind, label) {
    return runWithAdAudio(audio, () => new Promise((resolve) => {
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
    }));
  }

  let busy = false;
  let lastResult = null;   // 마지막 보상형 결과: 'rewarded' | 'skipped' | 'unavailable'

  async function showRewarded(id) {
    lastResult = null;
    if (remaining(id) <= 0) { lastResult = 'skipped'; return false; }
    if (busy) { lastResult = 'unavailable'; return false; }
    busy = true;
    let result = 'skipped';
    try {
      const A = admob();
      if (A) {
        // 안드로이드 앱: 실제 AdMob 보상형만. 준비 전이거나 실패해도 데모 광고로 넘어가지 않음
        result = await nativeRewarded(A);
        if (result === 'unavailable') noFill();
      } else if (h5) {
        const ok = await h5Break('reward', id);
        if (!ok) noFill();
        result = ok ? 'rewarded' : 'unavailable';
      } else {
        result = (await demoAd('rewarded', REWARDED[id].label)) ? 'rewarded' : 'skipped';
      }
    } catch (e) {
      console.warn('showRewarded', e);
      result = 'unavailable';
    } finally {
      busy = false;
    }
    const ok = result === 'rewarded';
    lastResult = result;
    if (ok) {
      st.counts[id] = (st.counts[id] || 0) + 1;
      st.totalRewarded++;
      save();
      onReward && onReward(id);
    }
    return ok;
  }

  // 전면 광고: 잠자기(하루 전환)에서만. 3일차부터, 이틀에 한 번 — 웹(데모/애드센스)에서만.
  // 안드로이드 앱은 보상형만 쓰기로 해서 전면 광고를 띄우지 않음.
  async function maybeInterstitial() {
    if (STEAM) return;
    if (admob()) return;
    const day = getDay();
    if (st.removeAds || day < 3 || day - st.lastInterstitialDay < 2) return;
    st.lastInterstitialDay = day;
    st.interstitialCount++;
    save();
    if (h5) {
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
  // 웹 배너 (시장 창 아래): 애드센스 광고 단위가 있으면 실제 배너, 없으면 자리 표시 (안드로이드 앱은 배너 없음)
  function bannerHtml() {
    if (st.removeAds || STEAM) return '';
    if (admob()) return '';
    if (webAds && ADSENSE.bannerSlot) return `<div class="ad-banner real"><span class="ad-label">광고</span><ins class="adsbygoogle" style="display:inline-block;width:320px;height:50px" data-ad-client="${ADSENSE.client}" data-ad-slot="${ADSENSE.bannerSlot}"${ADSENSE.test ? ' data-adtest="on"' : ''}></ins></div>`;
    return webAds ? '' : '<div class="ad-banner">광고 배너 자리 (320×50) · 시장 창에서만 표시</div>';
  }
  function fillBanner(root) {
    const ins = root && root.querySelector('ins.adsbygoogle:not([data-adsbygoogle-status])');
    if (ins) try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* 광고 차단 등 */ }
  }

  // 배너: 안드로이드 앱에서는 쓰지 않음 (보상형만)
  async function banner() {}

  return {
    showRewarded, maybeInterstitial, banner, remaining, bannerHtml, fillBanner,
    get lastResult() { return lastResult; },
    get removeAds() { return st.removeAds; },
    set removeAds(v) { st.removeAds = v; save(); },
    get stats() { return { ...st }; },
    isNative: () => !!admob(),
  };
}
