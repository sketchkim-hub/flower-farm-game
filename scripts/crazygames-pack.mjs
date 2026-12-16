// CrazyGames 업로드 준비: dist-crazygames 에서 게임에 필요 없는 사이트 파일을 빼고 zip 으로 묶음
// 사용: npm run build:crazygames  (vite build --mode crazygames 다음에 자동 실행)
// 결과: release/flower-path-farm-crazygames.zip  (zip 맨 위에 index.html)
// 외부 패키지 없이 Node 내장 zlib 로 zip 을 만듦
import { readdirSync, statSync, readFileSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';

const OUT = 'dist-crazygames';
const ZIP_DIR = 'release';
const ZIP = join(ZIP_DIR, 'flower-path-farm-crazygames.zip');

if (!existsSync(join(OUT, 'index.html'))) { console.error(`${OUT}/index.html 이 없어요. 먼저 vite build --mode crazygames`); process.exit(1); }

// public/ 에서 함께 복사된 웹사이트 전용 파일 (CrazyGames 에서는 외부 링크·광고 파일 금지)
const DROP_FILES = ['CNAME', 'ads.txt', 'app-ads.txt', 'robots.txt', 'sitemap.xml', 'site.css'];
const DROP_DIRS = ['img'];   // 사이트 글에 쓰는 사진 (게임은 쓰지 않음)
for (const f of readdirSync(OUT)) {
  const p = join(OUT, f);
  if (DROP_FILES.includes(f) || (f.endsWith('.html') && f !== 'index.html')) rmSync(p);
  else if (DROP_DIRS.includes(f) && statSync(p).isDirectory()) rmSync(p, { recursive: true });
}

// 남은 파일 목록
const files = [];
(function walk(d) {
  for (const f of readdirSync(d).sort()) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p); else if (!f.endsWith('.map')) files.push(p);
  }
})(OUT);

// 안전 점검: 광고 스크립트·사이트 링크가 남아 있으면 실패
const html = readFileSync(join(OUT, 'index.html'), 'utf8');
const problems = [];
if (/googlesyndication|adsbygoogle|google-adsense/.test(html)) problems.push('index.html 에 애드센스가 남아 있음');
if (!html.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) problems.push('index.html 에 CrazyGames SDK 스크립트가 없음');
for (const f of files) if (/\.js$/.test(f) && /pagead2\.googlesyndication/.test(readFileSync(f, 'utf8'))) problems.push(`${f} 에 애드센스 주소가 남아 있음`);
if (problems.length) { console.error('❌ ' + problems.join('\n❌ ')); process.exit(1); }

// zip (deflate). 이름은 / 로, index.html 은 맨 위
let total = 0;
const parts = [], central = [];
let offset = 0;
const dosTime = (d) => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
const dosDate = (d) => (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
const now = new Date();
for (const f of files) {
  const name = Buffer.from(relative(OUT, f).split(sep).join('/'), 'utf8');
  const data = readFileSync(f);
  total += data.length;
  const comp = deflateRawSync(data, { level: 9 });
  const useStore = comp.length >= data.length;
  const body = useStore ? data : comp;
  const crc = crc32(data) >>> 0;
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(useStore ? 0 : 8, 8);
  h.writeUInt16LE(dosTime(now), 10); h.writeUInt16LE(dosDate(now), 12); h.writeUInt32LE(crc, 14);
  h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
  parts.push(h, name, body);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(useStore ? 0 : 8, 10);
  c.writeUInt16LE(dosTime(now), 12); c.writeUInt16LE(dosDate(now), 14); c.writeUInt32LE(crc, 16);
  c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28);
  c.writeUInt32LE(offset, 42);
  central.push(c, name);
  offset += h.length + name.length + body.length;
}
const cdSize = central.reduce((s, b) => s + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(offset, 16);
mkdirSync(ZIP_DIR, { recursive: true });
const zip = Buffer.concat([...parts, ...central, end]);
writeFileSync(ZIP, zip);

const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';
console.log(`✅ CrazyGames 빌드: 파일 ${files.length}개 · 전체 ${mb(total)} · zip ${mb(zip.length)} → ${ZIP}`);
if (files.length > 1500) console.warn('⚠️ 파일이 1500개를 넘어요 (CrazyGames 제한)');
if (total > 250 * 1024 * 1024) console.warn('⚠️ 전체 크기가 250MB를 넘어요 (CrazyGames 제한)');
