# Google Play 등록 가이드

## 만들어진 파일

| 파일 | 용도 |
| --- | --- |
| `kkotgilfarm-1.0.0.aab` | Play Console에 올리는 앱 번들 (업로드 키로 서명됨) |
| `kkotgilfarm-upload.jks` + `upload-key-info.txt` | **업로드 키** — 저장소에 넣지 않았습니다. 잃어버리면 업데이트를 못 올리니 안전한 곳 두 군데 이상에 보관 |
| `store/icon-512.png` | 스토어 앱 아이콘 (512×512) |
| `store/feature-1024x500.png` | 그래픽 이미지 (1024×500) |
| `store/screenshot-1~4.png` | 휴대전화 스크린샷 (1080×1920) |
| `https://sketchkim-hub.github.io/flower-farm-game/privacy.html` | 개인정보처리방침 URL |

앱 정보: 패키지 이름 `com.sketchkimhub.kkotgilfarm` · 버전 1.0.0 (versionCode 1) · minSdk 24 · targetSdk 36 · Capacitor 8

> 패키지 이름은 한 번 올리면 바꿀 수 없습니다. 바꾸려면 첫 업로드 전에 `capacitor.config.json` 의 `appId` 와
> `android/app/build.gradle` 의 `namespace`/`applicationId` 를 같이 바꾸고 다시 빌드하세요.

## 올리기 전에 꼭 바꿀 것: 광고

지금은 **Google 테스트 광고**가 나옵니다 (실제 수익 없음). 정식 출시 전에:

1. https://admob.google.com 에서 앱을 추가하고 광고 단위 3개(보상형·전면·배너)를 만듭니다.
2. `src/adConfig.js` 의 ID 3개를 바꾸고 `testing: false` 로.
3. `android/app/src/main/AndroidManifest.xml` 의 `APPLICATION_ID` 값을 AdMob 앱 ID(`ca-app-pub-…~…`)로.
4. 다시 빌드 (아래 '새 버전 만들기').

테스트 트랙(내부 테스트)에는 지금 파일 그대로 올려 실제 기기에서 확인해도 됩니다.

## Play Console 순서

1. https://play.google.com/console 에서 개발자 계정 만들기 (등록비 25달러, 본인 인증).
2. **앱 만들기** → 이름 `꽃길농장`, 기본 언어 한국어, 앱/게임 = **게임**, 무료.
3. **테스트 → 내부 테스트 → 새 버전 만들기** → `kkotgilfarm-1.0.0.aab` 업로드.
   처음 올릴 때 **Play 앱 서명**을 사용하도록 안내가 나오면 그대로 동의합니다 (Google이 배포 키를 관리, 우리는 업로드 키만 보관).
4. 테스터(본인 Gmail) 추가 → 링크로 기기에 설치해 확인.
5. 왼쪽 **앱 콘텐츠**:
   - 개인정보처리방침: 위 URL
   - 광고: **예, 광고 포함**
   - 앱 액세스 권한: 모든 기능 제한 없음
   - 콘텐츠 등급 설문: 폭력·도박 없음 → 보통 전체이용가
   - 타겟층: 만 13세 이상 권장 (만 13세 미만을 포함하면 가족 정책·광고 제한이 적용됨)
   - 데이터 보안: 아래 표
6. **스토어 등록정보**: 아래 문구와 `store/` 이미지.
7. 개인 개발자 계정은 정식 출시 전에 **비공개 테스트(테스터 12명 이상, 14일)** 가 필요할 수 있습니다. Play Console 안내를 따르세요.
8. **프로덕션 → 새 버전** → 검토 제출.

### 데이터 보안 답변 (AdMob 기준)

| 항목 | 답 |
| --- | --- |
| 데이터 수집 여부 | 예 (광고 SDK) |
| 수집 데이터 | 기기 또는 기타 ID (광고 ID), 앱 상호작용·진단 정보 |
| 용도 | 광고 또는 마케팅, 분석 |
| 전송 중 암호화 | 예 |
| 삭제 요청 | 앱 삭제 시 기기 데이터 삭제 (서버 저장 없음) |
| 게임 진행 데이터 | 기기에만 저장, 수집 안 함 |

## 스토어 등록 문구

**앱 이름**: 꽃길농장

**간단한 설명 (80자 이내)**
봉오리일 때 잘라 양재 경매 시세로 파는 3D 화훼 절화 농장 게임

**자세한 설명**
```
🌷 꽃길농장 — 3D 화훼 절화 농장

씨앗을 심고 물을 주고, 꽃이 봉오리일 때 잘라 시장에 파세요.
실제 절화 농가처럼 '수확 타이밍'이 품질을 결정합니다.

🌹 절화 10종 + 들꽃·들풀 8종
장미, 튤립, 해바라기, 백합, 국화, 거베라, 카네이션, 리시안셔스, 안개꽃, 유칼립투스.
농장 둘레에서 제비꽃·구절초·갈대·억새도 채취할 수 있어요.

📈 양재 화훼공판장 경매를 닮은 시세
졸업식·어버이날·추석·연말엔 값이 오르고 한여름엔 내려가요.
한꺼번에 많이 팔면 값이 떨어지니 저온 저장고에 두었다가 좋은 날 파세요.

🏡 농장을 키우는 재미
땅을 사서 개간하고, 유리온실을 짓고, 물탱크로 자동 급수를 하고,
관리기로 밭을 한 번에 갈아엎어요. 바구니에서 전동 운반차까지!

❄️ 사계절
봄·여름·가을·겨울마다 풍경과 키울 꽃이 바뀌어요.
겨울엔 비닐 터널로 서리를 막고, 잡초는 호미로 뽑아요.

🤝 작목반
이웃 농부들과 주간 공동 출하 목표를 함께 채우고 보상을 나눠 받아요.

💾 저장 슬롯 3개, 다른 기기로 옮기는 저장 코드
🎵 오르골 배경음악과 귀여운 효과음
```

## 새 버전 만들기

1. 코드 수정 후 `android/app/build.gradle` 의 `versionCode` 를 1 올리고 `versionName` 도 바꿉니다 (예: 2 / "1.0.1").
2. GitHub 저장소 **Actions → Build Android AAB → Run workflow** (또는 `v1.0.1` 같은 태그 푸시).
3. 끝나면 `android-build` 브랜치(또는 실행 결과의 아티팩트)에서 `app-release-unsigned.aab` 를 받습니다.
4. 업로드 키로 서명:
   ```bash
   jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore kkotgilfarm-upload.jks app-release-unsigned.aab upload
   ```
5. Play Console에 올립니다.

로컬에서 직접 빌드하려면 Android Studio(또는 Android SDK + JDK 21) 설치 후:
```bash
npm ci && npm run build && npx cap sync android && cd android && ./gradlew bundleRelease
```
