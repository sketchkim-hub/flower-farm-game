// 글꼴을 게임 안에 내장 (Google Fonts 요청 없이 오프라인에서도 같은 글꼴): src/fonts.css 생성
// woff2 만 쓰고, 한글은 unicode-range 조각으로 나뉘어 화면에 나온 글자의 조각만 읽음
import { readFileSync, writeFileSync } from 'node:fs';
const parts = [['noto-sans-kr', '400'], ['noto-sans-kr', '700'], ['jua', '400']];
let css = '/* 자동 생성: node scripts/gen-fonts.mjs (@fontsource, OFL) */\n';
for (const [pkg, w] of parts) {
  const src = readFileSync(`node_modules/@fontsource/${pkg}/${w}.css`, 'utf8');
  css += src
    .replace(/url\(\.\/files\/([^)]+\.woff2)\) format\('woff2'\), url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, `url(../node_modules/@fontsource/${pkg}/files/$1) format('woff2')`)
    .replace(/\/\*[^*]*\*\/\n/g, '');
}
writeFileSync('src/fonts.css', css);
console.log('fonts.css', css.length);
