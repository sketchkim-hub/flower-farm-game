// 동양풍 홍보 영상 렌더: node promo/oriental/tools/render.cjs [--fps 30] [--size 1280x720]
// vite 개발 서버(5174)가 떠 있어야 함. 프레임 → ffmpeg MP4 (봄 테마 음악 합성 포함)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FPS = +arg('--fps', 30), [W, H] = arg('--size', '1280x720').split('x').map(Number);
const OUT = path.join(__dirname, '..', 'out'), FR = path.join(OUT, 'frames');
fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.goto('http://localhost:5174/promo/oriental/index.html?capture');
  await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await p.evaluate(() => document.fonts.ready);
  const dur = await p.evaluate(() => window.__duration), n = Math.round(dur * FPS), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.__render(t), i / FPS);
    await p.screenshot({ path: path.join(FR, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 60 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000) | 0}s`);
  }
  // 음악: 게임의 봄 테마('새싹 왈츠')를 영상 길이만큼 합성
  const b64 = await p.evaluate(async (dur) => {
    const m = await import('/src/audio.js');
    const a = m.createAudio(); a.setSeason(0);
    const buf = await a.renderPreview(dur + 1, false);
    const ch = [buf.getChannelData(0), buf.getChannelData(1)], len = buf.length;
    const dv = new DataView(new ArrayBuffer(44 + len * 4));
    const w = (o, s) => [...s].forEach((c, k) => dv.setUint8(o + k, c.charCodeAt(0)));
    w(0, 'RIFF'); dv.setUint32(4, 36 + len * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, 44100, true); dv.setUint32(28, 44100 * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, len * 4, true);
    let o = 44; for (let k = 0; k < len; k++) for (let c = 0; c < 2; c++) { dv.setInt16(o, Math.max(-1, Math.min(1, ch[c][k] * 0.9)) * 32767, true); o += 2; }
    let s = ''; const u = new Uint8Array(dv.buffer); for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768));
    return btoa(s);
  }, dur);
  fs.writeFileSync(path.join(OUT, 'music.wav'), Buffer.from(b64, 'base64'));
  await b.close();
  const mp4 = path.join(OUT, 'flower-farm-promo-oriental.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(FR, 'f%05d.jpg'), '-i', path.join(OUT, 'music.wav'),
    '-filter_complex', `[1:a]afade=t=in:d=0.6,afade=t=out:st=${dur - 2}:d=2,loudnorm=I=-16[a]`, '-map', '0:v', '-map', '[a]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-c:a', 'aac', '-b:a', '192k', '-shortest', mp4]);
  console.log('wrote', mp4);
})();
