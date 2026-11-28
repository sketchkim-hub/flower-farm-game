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
