# CrazyGames 빌드 (Flower Path Farm · 꽃길농장)

크레이지게임즈(https://www.crazygames.com/) 전용 웹 빌드입니다. 기존 웹(GitHub Pages)·안드로이드(Capacitor)·Steam 빌드는 바뀌지 않습니다.
CrazyGames build only. Web, Android and Steam builds are unchanged.

## 빌드 / Build

~~~bash
npm ci
npm run build:crazygames
# → dist-crazygames/  (게임 파일)
# → release/flower-path-farm-crazygames.zip  (업로드용, zip 맨 위에 index.html)
~~~

- Vite 모드 crazygames: 빌드 시점에 __CRAZYGAMES__ = true 가 되어 아래 차이가 켜집니다.
- zip 은 scripts/crazygames-pack.mjs 가 만듭니다(외부 패키지 없음). 사이트 전용 파일(CNAME, ads.txt, app-ads.txt, robots.txt, sitemap.xml, site.css, img/, index.html 외 *.html)을 빼고, index.html 에 애드센스가 남았거나 SDK 스크립트가 없으면 실패합니다.
- 정식 공개(Full Launch)에서 SDK 광고를 켤 때: CRAZYGAMES_ADS=1 npm run build:crazygames
  (기본값은 광고 꺼짐 = Basic Launch. 이때 보상 버튼은 숨겨지고 R 키도 동작하지 않습니다.)
- 로컬 확인: npx vite preview --outDir dist-crazygames 또는 dist-crazygames 를 아무 정적 서버로 열기. localhost 에서는 SDK 환경이 local 입니다.

## 크레이지게임즈 빌드에서 달라지는 점

| 항목 | 내용 |
| --- | --- |
| 언어 | 저장된 선택이 없으면 영어. 홈 화면 🌐 로 한국어 선택 가능. html lang="en", 제목 "Flower Path Farm" |
| 광고 | 애드센스 메타·스크립트, 데모 광고, 배너 자리, AdMob/Capacitor 경로, 가방의 '광고 제거' 토글 없음. Capacitor·AdMob 은 빈 모듈로 대체 |
| 보상 버튼 | SDK 광고를 쓸 수 있을 때만 표시(CRAZYGAMES_ADS=1). 광고 요청부터 끝날 때까지 게임 멈춤·음소거·화면 전체 막기 |
| 외부 링크 | 개인정보처리방침·이용약관(https://flowerpathfarm.com/privacy.html, /terms.html)만. 홈 하단·도움말 모두 |
| SDK v3 | index.html 에서 crazygames-sdk-v3.js 로드 → src/cg-boot.js 가 await SDK.init() 후 게임 시작 |
| 로딩 | game.loadingStart() / loadingStop() |
| 플레이 상태 | 실제로 노는 중이면 gameplayStart(), 홈·창·광고·탭 숨김이면 gameplayStop() |
| 소리 | game.settings.muteAudio 와 변경 알림(addSettingsChangeListener)을 따름. 게임 안 소리 설정보다 우선 |
| 저장 | SDK 데이터 모듈(localStorage 와 같은 API, 같은 키). 못 쓰면 localStorage 로 돌아감 |
| SDK 없음 | 스크립트가 막혔거나 환경이 disabled 이면 SDK 없이 그대로 동작 |

관련 파일: src/crazygames.js, src/cg-boot.js, src/storage.js, src/stubs/capacitor.js, scripts/crazygames-pack.mjs, vite.config.js

## 제출 체크리스트 / Submission checklist

- [x] 상대 경로(base './')
- [x] 영어 기본
- [x] 외부 광고(애드센스 등) 없음, 데모 광고 없음
- [x] 외부 링크는 개인정보·약관만
- [x] 자체 전체화면 버튼 없음
- [x] SDK v3 초기화, loading/gameplay 이벤트, muteAudio, 데이터 모듈
- [x] 크기: 파일 345개, 전체 약 15.1MB, zip 약 8.7MB (제한: 파일 1500개, 전체 250MB, 초기 다운로드 50MB)
- [ ] 개발자 포털에서 업로드 후 Preview 도구로 확인 (로그인한 이용자의 저장 동기화 포함)
- [ ] 제출 화면에서 Progress Save(저장 진행) 켜기 — 데이터 모듈을 쓰므로 필요
- [ ] 커버 3장(1920x1080, 800x1200, 800x800)과 미리보기 영상 2개(가로 1080p, 세로 2:3)
- [ ] 정산 정보(Tipalti)는 계정 주인이 직접 입력
- [ ] 최종 제출은 승인 후

### Full Launch 때 할 일
- CRAZYGAMES_ADS=1 로 빌드해 SDK 광고 켜기, Preview 에서 보상형 광고 확인
- 하루 전환 때 나오는 중간(midgame) 광고 위치와 빈도 점검 (플레이 중 끼어들지 않는지)
- 홈 화면을 거쳐 시작하는 흐름이 '바로 플레이' 요건에 맞는지 점검

## 영문 소개글 / English listing (draft)

**Title:** Flower Path Farm

**Short description:**
Grow flowers, cut them while they are still buds, and sell them at the flower auction in this cozy 3D farming game.

**Long description:**
Flower Path Farm is a relaxing 3D farming game about growing cut flowers.

Till your beds, plant tulips, roses, gerberas and more, water them, and keep weeds and pests away. Cut flowers are worth the most when you harvest them at the bud stage, so timing matters. Take your harvest to the flower market and sell it at auction prices that change every day, or fill orders from local shops.

As you level up you earn skill points, unlock new land and build a greenhouse, a cold storage and other facilities. Hire workers to help with the daily chores, watch the weather, and grow your little farm into a busy flower business through the seasons.

There is a step-by-step tutorial for your first day, and you can choose Easy, Normal or Realistic difficulty.

**Controls:**
- Move: W A S D or arrow keys (touch: joystick on the left)
- Use tool: Space (touch: Use button)
- Interact: E
- Tools: 1 hoe, 2 seeds, 3 watering can, 4 fertilizer, 5 shears, 6 weeder
- Change seed type: press 2 again, or [ ]
- Camera: drag with the mouse to rotate, mouse wheel to zoom (keys , . and - =)
- Bag: B · Skills: K · Help: H · Save: P

**Tags (suggested):** farming, simulation, casual, cozy, flowers, 3d, management, relaxing, singleplayer

**Category (suggested):** Simulation
