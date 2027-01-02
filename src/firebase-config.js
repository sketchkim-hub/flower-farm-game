// ============================================================
// Firebase 웹 설정 (공개되어도 되는 값입니다)
// ------------------------------------------------------------
// Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) → SDK 설정에서
// firebaseConfig 객체를 그대로 붙여 넣으세요.
// 서비스 계정 키·관리자 비밀은 절대 넣지 마세요.
//
// 값이 비어 있으면 '내 농장 자랑하기'는 링크 없이
// 사진을 기기에 저장하거나 공유하는 방식으로 동작하고,
// '친구 초대' 버튼은 숨겨집니다.
// 자세한 순서는 docs/FARM_SHARE.md 와 docs/REFERRAL.md 를 보세요.
// ============================================================

export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

// 공유 링크에 쓰는 공개 사이트 주소 (안드로이드 앱에서도 이 주소로 엽니다)
export const SHARE_SITE_ORIGIN = 'https://flowerpathfarm.com';

export function isFirebaseConfigured(cfg = FIREBASE_CONFIG) {
  return !!(cfg && cfg.apiKey && cfg.projectId && cfg.appId);
}
