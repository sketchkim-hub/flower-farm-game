# 내 농장 자랑하기 · Firebase 설정

게임은 원래 서버가 없습니다. 공유 링크를 쓰려면 **무료 Spark** 요금제의 Firebase 프로젝트만 있으면 됩니다.
Cloud Storage, Cloud Functions, Blaze 업그레이드는 필요 없습니다.

이 저장소는 프로젝트를 만들거나 배포하지 않습니다. 아래는 운영자가 직접 할 일입니다.

## 1. 프로젝트

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 프로젝트를 만듭니다. 요금제는 **Spark(무료)** 로 둡니다.
2. **Authentication → Sign-in method → 익명** 을 켭니다.
3. **Firestore Database** 를 만듭니다. 위치는 이용자가 많은 곳(예: `asia-northeast3` 서울)을 고르고, **프로덕션 모드**로 시작합니다.
4. 웹 앱을 추가하고 `firebaseConfig` 값을 복사합니다.

## 2. 설정 붙여 넣기

`src/firebase-config.js` 의 `FIREBASE_CONFIG` 에 콘솔 값을 붙여 넣습니다.
웹 API 키는 공개되어도 됩니다. **서비스 계정 JSON, 관리자 비밀은 넣지 마세요.**

```js
export const FIREBASE_CONFIG = {
  apiKey: '...',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT',
  storageBucket: 'YOUR_PROJECT.appspot.com',
  messagingSenderId: '...',
  appId: '...',
};
```

Authentication → Settings → **승인된 도메인**에 다음을 넣습니다.

- `flowerpathfarm.com`
- `localhost`
- 안드로이드 앱 WebView 용 `localhost` (Capacitor 기본)

## 3. 규칙 배포

저장소 루트에서:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use YOUR_PROJECT_ID
npx -y firebase-tools@latest deploy --only firestore:rules
```

규칙은 `firestore.rules` 에 있습니다. 공유 글은 누구나 읽을 수 있고, 올리기는 익명 로그인 + 스키마 검사 + 90초에 한 번입니다.

로컬에서 규칙을 시험하려면:

```bash
npm run test:rules
```

## 4. 동작

- 설정이 비어 있으면 버튼은 사진을 저장·공유만 하고, 링크는 만들지 않습니다.
- 설정이 있으면 JPEG(가로 약 800px, 문서 250KB 이하를 목표)를 Firestore 문서에 넣고
  `https://flowerpathfarm.com/farm.html?id=...` 링크를 만듭니다.
- 보기 페이지에서 구글 플레이 설치와 웹 플레이로 이어집니다. 공유한 사람의 추천 코드가 있으면 그 버튼에 코드가 붙습니다. 친구 초대는 [REFERRAL.md](REFERRAL.md)를 보세요.

## 5. Spark 한도와 비용

Spark 무료 한도(대략, 콘솔 기준이 우선):

- 저장 1 GiB, 문서 읽기 하루 5만, 쓰기 하루 2만
- 사진 한 장이 대략 80~200KB 이면 수천 장까지 저장할 수 있습니다.
- 목록 조회는 최근 8개만 읽습니다.
- 한도를 넘기면 그날은 새 공유·조회가 실패할 수 있습니다. 유료로 바꾸지 않아도 게임 플레이 자체는 됩니다.

사진과 글이 쌓이면 콘솔에서 오래된 `farmShares` 문서를 지우면 됩니다.
