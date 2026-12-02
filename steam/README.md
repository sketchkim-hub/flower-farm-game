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
| `screenshots/*.png` | 스크린샷 7장 (1920×1080, 영어 화면) |
| `description-en.md`, `description-ko.md` | 짧은 설명 · 게임 정보 · 태그 · 사양 |
| `electron/icon.png` | 앱 아이콘 (512×512) — Steamworks 클라이언트 아이콘은 이걸 .ico(Windows)로 바꿔 올리세요 |

캡슐 규칙: 게임 로고(이름)는 꼭 넣고, 리뷰 점수·할인 문구·수상 문구는 넣지 않습니다. 지금 이미지는 그 규칙에 맞게 만들었습니다.

## 5. 콘텐츠 설문에서 체크할 것

- **AI 사용 공개**: 이 게임의 코드·3D 모델·음악·문구는 AI 도구(Claude)의 도움으로 만들었습니다. 콘텐츠 설문의 'AI 생성 콘텐츠' 항목에 '사전 생성 콘텐츠(Pre-Generated)'로 정직하게 적어 주세요. (게임 실행 중 AI가 새 콘텐츠를 만들지는 않습니다)
- 성인 콘텐츠·폭력 없음, 개인정보 수집 없음, 광고 없음(Steam 판)
- 지원 언어: 영어(인터페이스·자막 없음), 한국어(인터페이스)

## 6. 출시 전 확인 목록

- [ ] Windows PC에서 zip을 풀어 `FlowerPathFarm.exe` 실행 → 홈 화면 · 튜토리얼 · 저장 → 다시 켜서 이어하기
- [ ] F11(또는 Alt+Enter) 전체 화면, 홈 화면 '게임 종료'
- [ ] Steam Deck(또는 리눅스)에서 실행 — 터치·트랙패드로 조작되는지
- [ ] 상점 페이지 '출시 예정' 공개 후 최소 2주 이상 위시리스트 모으기 (Steam은 출시 2주 전부터 '곧 출시' 페이지 공개를 요구)
- [ ] 가격 정하기 (예: 9,500원 / 6.99달러), 출시 할인

## 7. 앞으로 넣을 수 있는 것

- Steamworks SDK 연동(도전 과제·Steam 오버레이): `steamworks.js` 패키지로 Electron에서 불러올 수 있습니다.
- 언어 추가: `src/i18n/ja.json` 같은 파일을 만들고 `src/i18n/index.js`의 `LANGS`에 넣으면 됩니다. `node scripts/i18n-extract.mjs --missing`이 번역할 문장 목록을 만들어 줍니다.
- 게임패드 지원
