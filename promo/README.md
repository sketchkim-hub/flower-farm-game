# 꽃길농장 홍보 영상 (팝업 페이퍼크래프트)

[papercraft 스킬](https://github.com/xikhar/papercraft)(MIT)의 방식으로 만든 30초 홍보 영상입니다. 농장 전체가 카드지로 인쇄·재단된 팝업 디오라마로 접혀 올라오고, 틸트시프트 렌즈로 들여다보는 느낌입니다.

- 결과: `out/flower-farm-promo.mp4` (1280×720, 30 fps, 30초, 펠트 피아노 음악 + 종이 접힘 소리)
- 장면 코드: `scene.js` (이 프로젝트용으로 새로 그린 조각: 절화 5종 포기, 농부 '하나', 유리온실, 농가, 풍차, 꽃 시장 판매대, 한글 팻말)
- 키트: `papercraft/lib/`, `harness.js` (스킬에서 그대로 복사, MIT: `papercraft/LICENSE`), three.js r187 (`vendor/`, MIT)
- 글꼴: Noto Sans KR (`fonts/`, OFL)

## 컷 구성 (96 bpm, 한 마디 2.5초)

| 시간 | 컷 | 카메라 | 일어나는 일 |
| --- | --- | --- | --- |
| 0–7.5초 | 제목 | 내려오며 다가감 | 인쇄된 바닥 → '꽃길농장' 팻말이 접혀 올라옴 → 농장 전체가 차례로 펼쳐짐 |
| 7.5–15초 | 꽃밭 | 꽃밭 옆을 따라 이동 | 해바라기·백합·장미·튤립·거베라가 한 줄씩 피어오름, '봉오리일 때 수확!' |
| 15–22.5초 | 시장·온실 | 판매대 → 온실로 돎 | '양재 경매 시세로 판매', '온실 · 사계절 · 일꾼' |
| 22.5–30초 | 마무리 | 크레인 업으로 전체 | 노을빛으로 바뀌며 '지금 플레이!' + 게임 주소 |

## 다시 만들기

```bash
cd promo
npm i -g playwright@1.63.0   # 또는 이미 설치된 playwright
node tools/render.cjs --size 1280x720 --fps 30 --sec 30 --out out   # GPU가 있으면 --size 1920x1080
```

- 미리보기 스틸: `node tools/render.cjs --size 1280x720 --stills 2,10,18,28 --out out/stills`
- 브라우저로 보기: `python3 -m http.server -d promo 8000` 후 `http://localhost:8000/` (실시간 재생)
- `tools/render.cjs`는 고정 시계로 한 프레임씩 진행해 PNG로 찍고 ffmpeg로 MP4를 만들며, 페이지의 `renderAudio()`로 음악·종이 소리를 합성해 섞습니다(음악이 이끌고 종이 소리는 그 아래).
- GPU가 없는 서버에서는 SwiftShader(소프트웨어 GL)로 그려서 느립니다. GPU가 있는 PC에서는 훨씬 빠릅니다.
- 스킬 원본의 `papercraft/scripts/capture.py`도 함께 넣어 두었습니다(GPU 없는 서버용 `PC_SWIFTSHADER=1` 옵션 추가).
