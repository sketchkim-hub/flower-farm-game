// CrazyGames 판 연동 (npm run build:crazygames 에서만 켜짐)
// CrazyGames HTML5 SDK v3 — https://docs.crazygames.com/sdk/intro/
// 다른 빌드(웹·안드로이드·Steam)에서는 CG 가 false 라서 아래 함수가 모두 아무 일도 하지 않음.
// SDK 가 없거나(스크립트 차단) 환경이 'disabled'(CrazyGames 밖의 도메인)이면 조용히 건너뜀.

export const CG = typeof __CRAZYGAMES__ !== 'undefined' && __CRAZYGAMES__;
// 보상형 광고 사용 여부(빌드 시점). Basic Launch 는 광고가 꺼져 있으므로 기본값 false.
// Full Launch 때 CRAZYGAMES_ADS=1 npm run build:crazygames 로 켭니다.
export const CG_ADS = typeof __CG_ADS__ !== 'undefined' && __CG_ADS__;

let sdk = null;            // 쓸 수 있는 SDK (environment 가 'local' 또는 'crazygames')
let env = 'none';
let playing = false;
let adActive = false;

// 시작할 때 한 번: SDK 초기화를 기다림 (데이터 모듈이 저장을 미리 불러옴)
export async function initCrazyGames() {
  if (!CG) return;
  const S = window.CrazyGames && window.CrazyGames.SDK;
  if (!S) { console.info('[CrazyGames] SDK not loaded — running without it'); return; }
  try {
    await S.init();
    env = S.environment;
    if (env === 'local' || env === 'crazygames') sdk = S;
  } catch (e) {
    console.info('[CrazyGames] SDK init failed — running without it', e);
  }
}

const safe = (fn, fallback) => { if (!sdk) return fallback; try { return fn(sdk); } catch (e) { console.info('[CrazyGames]', e); return fallback; } };

export const cg = {
  get available() { return !!sdk; },
  get environment() { return env; },
  loadingStart: () => safe((s) => s.game.loadingStart()),
  loadingStop: () => safe((s) => s.game.loadingStop()),
  // 실제로 조작하는 중이면 true, 홈·창·광고·탭 숨김이면 false (같은 값은 다시 보내지 않음)
  setPlaying(on) {
    on = !!on && !adActive;
    if (on === playing || !sdk) return;
    playing = on;
    safe((s) => (on ? s.game.gameplayStart() : s.game.gameplayStop()));
  },
  get muted() { return safe((s) => !!(s.game.settings && s.game.settings.muteAudio), false); },
  onSettings(fn) { safe((s) => s.game.addSettingsChangeListener((st) => fn(st || {}))); },
  // 저장: 데이터 모듈(localStorage 와 같은 API). 못 쓰면 null
  get data() { return safe((s) => s.data, null); },
  get adsEnabled() { return CG_ADS && !!sdk; },
  get adActive() { return adActive; },
  // 광고 한 번. rewarded 는 끝까지 보면 true.
  // 요청하는 순간부터 끝날 때(adFinished/adError)까지 onStart → 게임 멈춤·음소거·화면 막기, 끝나면 onEnd
  // (CrazyGames 광고 규칙: 광고 요청은 바로 끝나지 않으므로 응답이 올 때까지 조작을 막아야 함)
  requestAd(type, { onStart, onEnd } = {}) {
    if (!cg.adsEnabled) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      adActive = true;
      cg.setPlaying(false);
      onStart && onStart();
      const end = (ok) => {
        if (settled) return;
        settled = true;
        adActive = false;
        onEnd && onEnd();
        resolve(ok);
      };
      try {
        sdk.ad.requestAd(type, {
          adStarted: () => {},
          adFinished: () => end(true),
          adError: (err) => { console.info('[CrazyGames] ad error', err); end(false); },
        });
      } catch (e) { console.info('[CrazyGames] requestAd', e); end(false); }
    });
  },
};

