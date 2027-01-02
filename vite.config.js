import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [i18n(), mode === 'steam' && steamHtml()],
  // 빌드할 때마다 바뀌는 값: 모델 파일 주소에 붙여 브라우저가 예전 모델을 쓰지 않게 함
  define: { __BUILD__: JSON.stringify(String(Date.now())), __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version), __STEAM__: JSON.stringify(mode === 'steam' || process.env.STEAM === '1') },
  build: {
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: { main: resolve('index.html'), farm: resolve('farm.html') } },
  },
}));
