const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  const logs = []; p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.goto('http://localhost:5190/index.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  const T = 0.012, F = 0.1;   // 나무 단순화 비율, 꽃 단순화 비율
  const R = 128;
  const N = 0.016;   // 낙엽수: 가까이 보이니 조금 더 촘촘하게
  const list = [
    ['PTT_Zelkova', { species: 'Japanese Zelkova', seed: 11, height: 7, leaf: '#5E8F3A', resolution: R }, N],
    ['PTT_Zelkova_autumn', { species: 'Japanese Zelkova', seed: 11, height: 7, leaf: '#C9792A', resolution: R }, N],
    ['PTT_Maple', { species: 'Japanese Maple', seed: 5, height: 5, leaf: '#6FA23E', resolution: R }, N],
    ['PTT_Maple_autumn', { species: 'Japanese Maple', seed: 5, height: 5, resolution: R }, N],
    ['PTT_Ginkgo', { species: 'Ginkgo', seed: 3, height: 7, leaf: '#7DAA45', resolution: R }, N],
    ['PTT_Ginkgo_autumn', { species: 'Ginkgo', seed: 3, height: 7, resolution: R }, N],
    ['PTT_Cherry', { species: 'Cherry Bloom', seed: 7, height: 6, resolution: R }, N],
    ['PTT_Pine', { species: 'Japanese Black Pine', seed: 9, height: 7, resolution: R }, T],
    ['PTT_Rose', { species: 'Garden Rose', seed: 4, height: 0.8, resolution: R }, F],
    ['PTT_Tulip', { species: 'Garden Tulip', seed: 4, height: 0.5, resolution: R }, F],
    ['PTT_Sunflower', { species: 'Common Sunflower', seed: 4, height: 1.6, resolution: R }, 1],
    ['PTT_Gerbera', { species: 'Barberton Daisy', seed: 4, height: 0.5, resolution: R }, 1],
    ['PTT_Cosmos', { species: 'Garden Cosmos', seed: 4, height: 1.0, resolution: R }, 1],
    ['PTT_Dandelion', { species: 'Dandelion', seed: 4, height: 0.3, resolution: R }, F],
    ['PTT_SilverGrass', { species: 'Chinese Silver Grass', seed: 4, height: 1.4, resolution: R }, 1],
    ['PTT_Reed', { species: 'Common Reed', seed: 4, height: 1.8, resolution: R }, 1],
  ];
  for (const [n, o, f] of list) { const info = await p.evaluate(([o, f]) => window.make(o, f).info, [o, f]); console.log(n, info.tris, info.size.join('x')); }
  const b64 = await p.evaluate((list) => window.exportGLB(list), list);
  fs.writeFileSync('/tmp/claude-0/treegen-work/plants.glb', Buffer.from(b64, 'base64'));
  console.log('glb', fs.statSync('/tmp/claude-0/treegen-work/plants.glb').size);
  console.log(logs.join('\n') || 'ok'); await b.close();
})();
