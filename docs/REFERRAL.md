# 친구 초대 · 추천인 링크

게임 안 **🤝 친구 초대**에서 내 추천 링크를 보냅니다. Firebase 설정은 [FARM_SHARE.md](FARM_SHARE.md)와 같고, Spark 요금제만 씁니다. Cloud Functions, Cloud Storage, Blaze는 필요 없습니다.

이 저장소는 Firebase 프로젝트를 만들거나 규칙을 배포하지 않습니다.

## 동작

- 웹 링크: `https://flowerpathfarm.com/?ref=CODE`
- 안드로이드 설치: `https://play.google.com/store/apps/details?id=com.sketchkimhub.kkotgilfarm&referrer=ref%3DCODE`
- 앱은 Play Install Referrer API로 `ref=CODE`를 읽습니다. 읽지 못하면 새 농장 며칠 안에 **추천 코드 입력**을 씁니다.
- 농장 자랑 페이지(`farm.html`)의 웹 플레이·설치 버튼에도 공유한 사람의 추천 코드가 붙습니다.
- `src/firebase-config.js`가 비어 있으면 초대 버튼이 숨겨집니다. 미리보기는 `?referralMock=1` 입니다.

## 선물

- 링크로 **새 농장**을 시작한 친구: 게임 머니 100만 원 + 보기용 **꽃길 친구 앞치마**
- 초대한 사람: 친구가 Lv.5가 되면 100만 원 + 보석 10개, 최대 10명
- 자기 추천, 이미 진행한 저장, 같은 친구의 중복 적립은 막습니다.
- 선물은 평점·리뷰와 관계가 없습니다.

## 추가로 배포할 것

PR #33과 같이 Anonymous Auth, Firestore, 승인 도메인을 준비한 뒤 규칙을 다시 배포합니다.

```bash
npx -y firebase-tools@latest deploy --only firestore:rules
```

로컬 규칙 시험:

```bash
npm run test:rules
```

## 남는 악용

익명 로그인은 앱 삭제·사이트 데이터 삭제 뒤 새 uid가 됩니다. 그래서 추천인 선물은 친구가 Lv.5가 된 뒤에만 주고, 한 추천인당 10명으로 막습니다. 레벨은 친구 기기가 올리므로, 마음먹으면 숫자를 속일 수 있습니다. 운영 중에 이상하면 콘솔에서 해당 `referralRedemptions` / `referralProfiles` 문서를 지우면 됩니다.
