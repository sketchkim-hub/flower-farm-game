// 광고 설정 — 출시 전에 꼭 바꾸세요
// 1) AdMob 콘솔(https://admob.google.com)에서 앱과 광고 단위를 만들고 아래 ID를 바꿉니다.
// 2) testing 을 false 로 바꿉니다. (테스트 ID로 실제 출시하면 수익이 나지 않습니다)
// 3) android/app/src/main/AndroidManifest.xml 의 APPLICATION_ID 도 본인 앱 ID(~ 가 들어간 값)로 바꿉니다.
export const AD_CONFIG = {
  testing: true,
  rewarded: 'ca-app-pub-3940256099942544/5224354917', // Google 공식 테스트 ID
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  banner: 'ca-app-pub-3940256099942544/6300978111',
};

// 웹(GitHub Pages 등) 광고 — Google AdSense. 승인 전에는 비워 두면 '데모 광고'가 나옵니다 (docs/ADSENSE.md)
// client: 애드센스 게시자 ID (예: 'ca-pub-1234567890123456') — site.config.json 의 adsenseClient 와 같게
// bannerSlot: 시장 창 아래 배너용 광고 단위 ID (숫자). 비우면 배너 없음
// h5Games: 애드센스 'H5 게임 광고'(Ad Placement API) 승인을 받으면 true → 하루 전환 전면 광고·보상형 광고가 실제 광고로
// test: 승인 전 시험 중이면 true (광고 요청에 테스트 표시)
export const ADSENSE = {
  client: '',
  bannerSlot: '',
  h5Games: false,
  test: true,
};
