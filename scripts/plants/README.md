# plants.glb 다시 만들기 (ProcThreeTree, MIT)

1. `git clone https://github.com/SamG-Coder/ProcThreeTree /tmp/claude-0/ext/ProcThreeTree && cd /tmp/claude-0/ext/ProcThreeTree && npm ci --ignore-scripts`
2. 이 폴더의 `index.html`(gen.js를 부르는 빈 페이지)·`gen.js`·`vite.config.mjs`를 `/tmp/claude-0/treegen-work/`에 두고
   `npx vite --config /tmp/claude-0/treegen-work/vite.config.mjs --port 5190` (ProcThreeTree 폴더에서)
3. `node export.cjs` → `/tmp/claude-0/treegen-work/plants.glb` → `public/models/plants.glb`

종류·씨앗(seed)·높이·잎 색·디테일은 `export.cjs`의 목록에서 바꿉니다. 게임에서 계절별로 어떤 모델을 쓰는지는 `src/world.js`의 `PTT_KINDS`.
