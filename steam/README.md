# Steam 출시 가이드 (Flower Path Farm · 꽃길농장)

Steam 판은 웹 게임을 **Electron**으로 감싼 PC 앱입니다. 광고가 없고(`STEAM=1` 빌드), 영어·한국어를 지원하며(첫 실행 때 PC 언어를 따르고 홈 화면 🌐에서 바꿈), 처음 하는 사람을 위한 **튜토리얼**이 들어 있습니다.

## 1. 빌드 파일 만들기

GitHub → Actions → **Build Steam (PC)** → Run workflow. 10분쯤 뒤 실행 결과 페이지 아래 Artifacts에서 받습니다.

| 파일 | 내용 |
| --- | --- |
| `FlowerPathFarm-steam-win-x64.zip` | Windows 64비트 앱 폴더 (`FlowerPathFarm.exe`) |
| `FlowerPathFarm-steam-linux-x64.zip` | Linux / Steam Deck 앱 폴더 (`FlowerPathFarm`) |

리눅스 빌드는 CI에서 실제로 실행해 게임 홈 화면이 뜨는지 확인(smoke test)한 뒤 올라갑니다.
직접 만들려면: `npm ci` 후 Windows에서 `npm run steam:win`, 리눅스에서 `npm run steam:linux` → `release/*-unpacked/`.

## 2. Steamworks 준비 (직접 해야 함)

> **비용**: Steam에 게임을 올리려면 무료 게임이든 유료 게임이든 **앱 하나당 Steam Direct 등록비 100달러**를 내야 합니다(게임 매출이 1,000달러를 넘으면 돌려받음). 게임 자체의 가격(유료 또는 무료)은 따로 정합니다. Steam 판 약관은 둘 다에 맞게 써 두었습니다.

1. [partner.steamgames.com](https://partner.steamgames.com)에서 Steamworks 가입, 세금·은행 정보 입력
2. **Steam Direct 등록비**(앱 하나당 100달러, 매출 1,000달러가 넘으면 환급) 결제 → **AppID** 발급
3. 앱 관리 → SteamPipe → 디포(Depot) 2개 만들기: Windows용, Linux용 → **DepotID** 확인
4. 설치 → 실행 옵션(Launch Options)
   - Windows: 실행 파일 `FlowerPathFarm.exe`
   - Linux(SteamOS): 실행 파일 `FlowerPathFarm`, 인자 `--no-sandbox`
5. Steam 클라우드(선택): 앱 관리 → Steam 클라우드 → 자동 클라우드(Auto-Cloud)
   - 바이트 한도 10MB, 파일 수 200
   - 루트 경로: Windows `WinAppDataRoaming` / 하위 경로 `Flower Path Farm/Local Storage` / 패턴 `*` / 재귀
   - Linux `LinuxXdgConfigHome` / 하위 경로 `Flower Path Farm/Local Storage` / 패턴 `*` / 재귀

## 3. 업로드 (SteamPipe)

1. [Steamworks SDK](https://partner.steamgames.com/downloads/list)를 받아 `tools/ContentBuilder/` 폴더를 씁니다.
2. 받은 zip을 풀어 넣기
   - `ContentBuilder/content/win/` ← Windows zip 안의 파일 전부
   - `ContentBuilder/content/linux/` ← Linux zip 안의 파일 전부
3. 이 폴더의 `scripts/*.vdf` 3개를 `ContentBuilder/scripts/`에 복사하고 `APPID`, `DEPOTID_WIN`, `DEPOTID_LINUX`를 실제 숫자로 바꿉니다.
4. 업로드:
   ```
   builder\steamcmd.exe +login <스팀계정> +run_app_build ..\scripts\app_build.vdf +quit
   ```
5. Steamworks → SteamPipe → 빌드에서 올라간 빌드를 `default` 브랜치에 라이브로 설정 → 리뷰 요청

## 4. 상점 페이지 자료 (`store/`)

| 파일 | Steam 항목 |
| --- | --- |
| `header_capsule_920x430.png` | 헤더 캡슐 |
| `small_capsule_462x174.png` | 작은 캡슐 |
| `main_capsule_1232x706.png` | 메인 캡슐 |
| `vertical_capsule_748x896.png` | 세로 캡슐 |
| `library_capsule_600x900.png` | 라이브러리 캡슐 |
| `library_hero_3840x1240.png` | 라이브러리 히어로 (글자 없음) |
| `library_logo_1280x720.png` | 라이브러리 로고 (투명 배경) |
| `page_background_1438x810.png` | 페이지 배경 |
| `screenshots/*.png` | 스크린샷 8장 (1920×1080, 영어 화면, Steam 판) — 08은 새 일꾼 6명이 밭에서 일하는 장면 |
| `description-en.md`, `description-ko.md` | 짧은 설명 · 게임 정보 · 태그 · 사양 |
| `library_header_920x430.png` | 라이브러리 헤더 캡슐 (라이브러리 자산에 따로 올림, 상점 헤더와 같은 그림) |
| `shortcut_icon_256.ico` / `shortcut_icon_256.png` | 바로가기 아이콘 256×256 (클라이언트 아이콘) |
| `app_icon_184.jpg` | 앱 아이콘 184×184 (커뮤니티 아이콘) |
| `app_icon_512.png` | 원본 아이콘 512×512 (앱 안의 `electron/icon.png`과 같음) |

캡슐 규칙: 게임 로고(이름)는 꼭 넣고, 리뷰 점수·할인 문구·수상 문구는 넣지 않습니다. 라이브러리 히어로·페이지 배경에는 글자가 없어야 해서, 게임 속 팻말·이름표까지 숨기고 찍었습니다. 스크린샷 8장은 **Steam 판(광고 버튼 없음)**으로 찍었고, 홈 화면 스크린샷에 '게임 종료'와 '저장은 이 컴퓨터에 남아요'가 보입니다.

## 5. 콘텐츠 설문에서 체크할 것

- **AI 사용 공개**: 이 게임의 코드·3D 모델(블렌더 스크립트)·음악·효과음·문구·번역은 AI 도구(Claude)의 도움으로 만들었습니다. 콘텐츠 설문의 'AI 생성 콘텐츠' 항목에 **사전 생성 콘텐츠(Pre-Generated)**로 적고, 상점 문구(`description-*.md` 끝의 AI 사용 안내)와 같은 내용으로 맞춰 주세요. 게임 실행 중 AI가 새 콘텐츠를 만들지는 않으므로 Live-Generated는 해당 없음.
- 성인 콘텐츠·폭력 없음, 개인정보 수집 없음, 광고 없음(Steam 판)
- 지원 언어: 영어(인터페이스·자막 없음), 한국어(인터페이스)

## 6. Steam 판이 웹·앱 판과 다른 점

- 광고 없음: 보상 센터·광고 버튼·아침 선물(광고 보상) 숨김, 광고 코드 꺼짐
- 홈 화면: '게임 종료', '저장은 이 컴퓨터에 남아요', 링크는 개인정보처리방침·이용약관만
- 개인정보처리방침·이용약관: Steam 판 전용(한국어 + English) — 개인정보 수집·광고 없음, 구매·환불은 Steam 약관
- 웹사이트 전용 페이지(게임 소개·가이드·도감·사이트맵)는 앱에 넣지 않음
- 글꼴(Noto Sans KR · Jua)을 앱 안에 내장 → 인터넷 없이도 같은 글꼴, 외부 요청 없음
- 개발자 도구(Ctrl+Shift+I)는 출시 빌드에서 꺼짐, 자동 업데이트 파일(app-update.yml) 없음 — 업데이트는 Steam이 담당
- 앱 묶음(asar)에는 게임 파일만 (node_modules 제외, 약 11MB)

## 7. 출시 전 확인 목록

- [ ] Windows PC에서 zip을 풀어 `FlowerPathFarm.exe` 실행 → 홈 화면 · 튜토리얼 · 저장 → 다시 켜서 이어하기
- [ ] F11(또는 Alt+Enter) 전체 화면, 홈 화면 '게임 종료'
- [ ] Steam Deck(또는 리눅스)에서 실행 — 터치·트랙패드로 조작되는지
- [ ] 상점 페이지 '출시 예정' 공개 후 최소 2주 이상 위시리스트 모으기 (Steam은 출시 2주 전부터 '곧 출시' 페이지 공개를 요구)
- [ ] 가격 정하기 (예: 9,500원 / 6.99달러), 출시 할인

## 8. 앞으로 넣을 수 있는 것

- Steamworks SDK 연동(도전 과제·Steam 오버레이): `steamworks.js` 패키지로 Electron에서 불러올 수 있습니다.
- 언어 추가: `src/i18n/ja.json` 같은 파일을 만들고 `src/i18n/index.js`의 `LANGS`에 넣으면 됩니다. `node scripts/i18n-extract.mjs --missing`이 번역할 문장 목록을 만들어 줍니다.
- 게임패드 지원
