// 꽃길농장 홍보 영상 렌더러 (Node + Playwright): 고정 시계로 한 프레임씩 진행 → PNG → ffmpeg MP4, 음악·종이 소리 믹스
// 사용: node tools/render.cjs [--size 1920x1080] [--fps 30] [--sec 30] [--from 0] [--stills 1,5,12] [--out out]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [W, H] = arg('size', '1920x1080').split('x').map(Number), FPS = +arg('fps', 30), SEC = +arg('sec', 30), FROM = +arg('from', 0);
const ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(ROOT, arg('out', 'out')), STILLS = arg('stills', '');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
(async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await p.goto(`http://127.0.0.1:${port}/index.html?capture&size=${W}x${H}`);
  await p.waitForFunction(() => window.__papercraft && window.__papercraft.ready, null, { timeout: 300000 });
  const canvas = await p.$('canvas');
  if (STILLS) {
    for (const t of STILLS.split(',').map(Number)) {
      await p.evaluate(([t, fps]) => { window.__papercraft.restart(); window.__papercraft.step(0); if (t > 0) window.__papercraft.step(t, fps); }, [t, FPS]);
      await canvas.screenshot({ path: path.join(OUT, `still-${t}.png`) });
      console.log('still', t);
    }
    await b.close(); srv.close(); return;
  }
  const fdir = path.join(OUT, 'frames'); fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir);
  await p.evaluate(([from, fps]) => { window.__papercraft.restart(); window.__papercraft.step(0); if (from > 0) window.__papercraft.step(from, fps); }, [FROM, FPS]);
  const n = Math.round(SEC * FPS), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    if (i > 0) await p.evaluate((fps) => window.__papercraft.step(1 / fps, fps), FPS);
    await canvas.screenshot({ path: path.join(fdir, `f_${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
    if (i % 20 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  // 소리: 종이 접힘 + 음악 (전체 길이를 한 번에)
  const au = await p.evaluate(async ([sec, from]) => {
    const r = await window.__papercraft.renderAudio(sec, { from });
    return { paper: r.paperWavB64, music: r.musicWavB64, flaps: r.flapCount };
  }, [SEC, FROM]);
  if (au.paper) fs.writeFileSync(path.join(OUT, 'paper.wav'), Buffer.from(au.paper, 'base64'));
  if (au.music) fs.writeFileSync(path.join(OUT, 'music.wav'), Buffer.from(au.music, 'base64'));
  console.log('audio flaps', au.flaps);
  await b.close(); srv.close();
  const mp4 = path.join(OUT, 'flower-farm-promo.mp4'), inputs = ['-framerate', String(FPS), '-i', path.join(fdir, 'f_%05d.jpg')];
  const hasP = !!au.paper, hasM = !!au.music;
  if (hasM) inputs.push('-i', path.join(OUT, 'music.wav'));
  if (hasP) inputs.push('-i', path.join(OUT, 'paper.wav'));
  // 음악이 이끌고 종이 소리는 약 18 dB 아래 (스킬의 믹스 규칙)
  const fil = hasM && hasP ? ['-filter_complex', `[2:a]volume=0.22[p];[1:a][p]amix=inputs=2:normalize=0,afade=t=out:st=${SEC - 1.5}:d=1.5,loudnorm=I=-16:TP=-1.5[a]`, '-map', '0:v', '-map', '[a]']
    : hasM ? ['-filter_complex', `[1:a]afade=t=out:st=${SEC - 1.5}:d=1.5,loudnorm=I=-16:TP=-1.5[a]`, '-map', '0:v', '-map', '[a]'] : [];
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, ...fil, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', mp4], { stdio: 'inherit' });
  console.log('wrote', mp4);
})();
