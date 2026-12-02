# 애드센스(Google AdSense) 신청 준비

웹 버전(GitHub Pages)에 애드센스 광고를 넣기 위한 조건과, 이 저장소에 이미 맞춰 둔 것을 정리했습니다. 정책은 바뀔 수 있으니 신청 직전에 [애드센스 고객센터](https://support.google.com/adsense)의 '사이트 승인 요건'을 한 번 확인하세요.

## 1. 이미 맞춰 둔 것

| 조건 | 상태 | 위치 |
| --- | --- | --- |
| 충분한 고유 콘텐츠 (게임만 있는 페이지는 '가치가 낮은 콘텐츠'로 거절되기 쉬움) | ✅ 게임 소개 · 플레이 가이드 · 절화 도감(18종 제철·수확 적기·시세 경향·행사) | `public/about.html`, `guide.html`, `flowers.html` |
| 개인정보처리방침 (AdSense·쿠키·맞춤 광고 끄는 법·EEA 동의 안내) | ✅ | `public/privacy.html` |
| 이용약관 · 문의 페이지 | ✅ | `public/terms.html`, `contact.html` |
| 모든 페이지에서 찾기 쉬운 메뉴·바닥글 링크 | ✅ 위 메뉴 + 바닥글, 게임 홈 화면·도움말에도 링크 | |
| 검색엔진용 설명·사이트맵 | ✅ 제목·설명·OG 태그, `sitemap.xml`, `robots.txt` | |
| HTTPS · 모바일 화면 | ✅ GitHub Pages HTTPS, 반응형 | |
| 광고 배치 정책 (실수 클릭 유도 금지, 플레이 화면 가리지 않기) | ✅ 배너는 시장 창 맨 아래 '광고' 표시와 함께, 보상형은 버튼을 눌러 고를 때만 | `src/ads.js` |
| 광고 코드 자리 | ✅ ID만 넣으면 켜짐 (비우면 지금처럼 데모 광고) | `site.config.json`, `src/adConfig.js` |

안내 페이지는 `npm run pages`(빌드할 때 자동)로 `scripts/site-pages.mjs`에서 만들어집니다. 꽃 데이터(`src/data.js`, `src/economy.js`)가 바뀌면 도감도 같이 바뀝니다.

## 2. 직접 해야 하는 것

### ① 도메인 정하기 (가장 중요)
애드센스는 **사이트의 루트 도메인**을 등록하고, 그 루트에 `ads.txt`가 있어야 합니다. 지금 주소 `sketchkim-hub.github.io/flower-farm-game/`는 하위 경로라 `ads.txt`를 루트(`sketchkim-hub.github.io/ads.txt`)에 둘 수 없습니다. 둘 중 하나를 고르세요.

- **추천: 개인 도메인 연결** (예: `kkotgilfarm.com`, 1년 1만~2만원대)
  1. 도메인을 산 뒤 DNS에 GitHub Pages 주소를 연결 ([GitHub 문서](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site))
  2. 저장소 Settings → Pages → Custom domain에 도메인 입력, Enforce HTTPS 켜기
  3. `site.config.json`의 `siteUrl`을 `https://kkotgilfarm.com/`으로 바꾸기
- **또는** `sketchkim-hub.github.io`라는 이름의 저장소를 만들어 루트 사이트로 쓰고, 그 저장소에 `ads.txt`를 둡니다.

### ② 문의 이메일 넣기
`site.config.json`의 `contactEmail`에 공개해도 되는 문의용 이메일을 넣으면 문의 페이지에 표시됩니다. (지금은 GitHub 이슈만 안내)

### ③ 애드센스 가입 · 사이트 등록
1. [adsense.google.com](https://adsense.google.com)에서 가입 → 사이트 추가 → 위 도메인 입력
2. 받은 게시자 ID(`ca-pub-숫자 16자리`)를 두 곳에 넣기
   - `site.config.json` → `"adsenseClient": "ca-pub-..."` (안내 페이지에 자동 광고 코드 + `ads.txt` 생성)
   - `src/adConfig.js` → `ADSENSE.client: 'ca-pub-...'`
3. 커밋·푸시하면 자동 배포됩니다. 애드센스 화면에서 '검토 요청'을 누르면 보통 며칠~몇 주 걸립니다.
4. 유럽 이용자 동의: 애드센스 → 개인정보 보호 및 메시지 → 'GDPR 메시지'를 만들어 켭니다(구글 인증 동의 관리 플랫폼).

### ④ 승인 후
- **배너**: 애드센스에서 디스플레이 광고 단위(320×50 고정 크기)를 만들고 숫자 ID를 `ADSENSE.bannerSlot`에 넣으면 시장 창 아래 배너가 실제 광고로 바뀝니다.
- **게임 전면·보상형 광고**: 애드센스의 **H5 게임 광고(Ad Placement API)**는 따로 신청해 승인을 받아야 합니다. 승인되면 `ADSENSE.h5Games: true`로 바꾸면 하루가 바뀔 때 전면 광고, '보상' 버튼에 실제 보상형 광고가 나옵니다. 광고가 없을 때는 보상을 주지 않고 안내만 합니다.
- 실제 운영을 시작하면 `ADSENSE.test`를 `false`로 바꿉니다.

## 3. 하지 말아야 할 것 (계정 정지 사유)
- 자기 광고 클릭, 지인에게 클릭 부탁, "광고를 눌러 주세요" 같은 문구
- 버튼 바로 옆·위에 광고를 붙여 실수 클릭 유도, 플레이 화면을 덮는 광고
- 보상형이 아닌 일반 광고(배너)를 보상과 맞바꾸기 — 보상은 H5 게임 광고의 보상형으로만
