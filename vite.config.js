import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // 빌드할 때마다 바뀌는 값: 모델 파일 주소에 붙여 브라우저가 예전 모델을 쓰지 않게 함
  define: { __BUILD__: JSON.stringify(String(Date.now())), __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version) },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
});
