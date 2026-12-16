// 광고 설정 — 안드로이드 앱(AdMob) 실제 광고
// 안드로이드 앱은 보상형 광고만 사용합니다. 전면·배너 광고는 앱에서 띄우지 않습니다.
// 개발 중 시험 광고를 보려면 testing: true 와 Google 테스트 보상형 ID(ca-app-pub-3940256099942544/5224354917)로 되돌리세요.
// 앱 ID(~)는 android/app/src/main/AndroidManifest.xml 의 APPLICATION_ID 에 있습니다.
export const AD_CONFIG = {
  testing: false,
  rewarded: 'ca-app-pub-5486420039490477/1877721580', // 꽃길농장 보상형 (실제)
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
