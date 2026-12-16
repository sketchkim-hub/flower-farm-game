import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { transformI18n, I18N_FILES } from './scripts/i18n-core.mjs';

// 한글 문장을 번역 함수 호출로 바꿈 (src/i18n)
const i18n = () => ({
  name: 'flowerfarm-i18n',
  enforce: 'pre',
  transform(code, id) {
    if (!I18N_FILES.test(id.split('?')[0])) return null;
    return { code: `import { __t } from './i18n/index.js';\n` + transformI18n(code), map: null };
  },
});

// Steam(PC) 판 index.html: 웹용 설명·공유 태그 대신 PC 앱 문구
const steamHtml = () => ({
  name: 'flowerfarm-steam-html',
  transformIndexHtml(html) {
    return html
      .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Flower Path Farm (꽃길농장) — a cozy 3D cut-flower farming game. 장미·튤립·백합을 키워 봉오리일 때 잘라 꽃 경매에 파는 3D 농장 게임." />')
      .replace(/<link rel="canonical"[^>]*>\n?/, '')
      .replace(/<meta property="og:[^>]*>\n?/g, '');
  },
});

// CrazyGames 판 index.html: 영어 기본, 애드센스·공유 태그·사이트 링크 없음, SDK v3 스크립트, 시작점은 cg-boot.js
// (public/*.html 은 건드리지 않음 — 빌드 결과물에서만 바뀜)
const PRIVACY = 'https://flowerpathfarm.com/privacy.html';
const TERMS = 'https://flowerpathfarm.com/terms.html';
const crazyHtml = () => ({
  name: 'flowerfarm-crazygames-html',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      return html
        .replace('<html lang="ko">', '<html lang="en">')
        .replace(/<title>[^<]*<\/title>/, '<title>Flower Path Farm</title>')
        .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Flower Path Farm — a cozy 3D cut-flower farming game. Grow roses, tulips and lilies, cut them at the bud stage and sell them at the flower auction." />')
        .replace(/<link rel="canonical"[^>]*>\n?/, '')
        .replace(/<meta property="og:[^>]*>\n?/g, '')
        .replace(/[ \t]*<meta name="google-adsense-account"[^>]*>\n?/g, '')
        .replace(/[ \t]*<script[^>]*googlesyndication[^>]*><\/script>\n?/g, '')
        .replace(/<noscript>[\s\S]*?<\/noscript>/, '<noscript><div style="max-width:640px;margin:40px auto;padding:16px;font-family:sans-serif">Flower Path Farm needs JavaScript to run.</div></noscript>')
        .replace(/<div class="logo">🌷 꽃길농장<\/div><div id="loadmsg">[^<]*<\/div>/, '<div class="logo">🌷 Flower Path Farm</div><div id="loadmsg">Loading…</div>')
        .replace(/<nav class="home-links">[\s\S]*?<\/nav>/, `<nav class="home-links"><a href="${PRIVACY}" target="_blank" rel="noopener">개인정보처리방침</a><a href="${TERMS}" target="_blank" rel="noopener">이용약관</a></nav>`)
        .replace('<script type="module" src="./src/main.js"><\/script>', '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"><\/script>\n<script type="module" src="./src/cg-boot.js"><\/script>');
    },
  },
});

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [i18n(), mode === 'steam' && steamHtml(), mode === 'crazygames' && crazyHtml()],
  // CrazyGames 판: Capacitor·AdMob 을 빈 모듈로 바꿔 묶음에서 뺌
  resolve: mode === 'crazygames' ? { alias: { '@capacitor/core': fileURLToPath(new URL('./src/stubs/capacitor.js', import.meta.url)), '@capacitor-community/admob': fileURLToPath(new URL('./src/stubs/capacitor.js', import.meta.url)) } } : {},
  // 빌드할 때마다 바뀌는 값: 모델 파일 주소에 붙여 브라우저가 예전 모델을 쓰지 않게 함
  define: { __BUILD__: JSON.stringify(String(Date.now())), __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version), __STEAM__: JSON.stringify(mode === 'steam' || process.env.STEAM === '1'), __CRAZYGAMES__: JSON.stringify(mode === 'crazygames'), __CG_ADS__: JSON.stringify(mode === 'crazygames' && process.env.CRAZYGAMES_ADS === '1') },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, ...(mode === 'crazygames' ? { outDir: 'dist-crazygames' } : {}) },
}));
