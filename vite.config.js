import { readFileSync } from 'node:fs';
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

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [i18n()],
  // 빌드할 때마다 바뀌는 값: 모델 파일 주소에 붙여 브라우저가 예전 모델을 쓰지 않게 함
  define: { __BUILD__: JSON.stringify(String(Date.now())), __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version), __STEAM__: JSON.stringify(mode === 'steam' || process.env.STEAM === '1') },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
}));
