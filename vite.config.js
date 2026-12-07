import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base: './' 로 두면 GitHub Pages(하위 경로)와 Vercel(루트) 어디에 올려도 동작합니다.
// 페이지가 여러 장: 첫 화면(index.html) + 보스마다 한 장(bosses/<보스>/index.html).
const page = (p) => resolve(import.meta.dirname, p);

// 첫 화면 구석에 보이는 만든 시각(한국 시간). 앱이 최신 버전을 받았는지 눈으로 확인용.
const BUILD_TIME = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');

export default defineConfig({
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(BUILD_TIME) },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        main: page('index.html'),
        harubang: page('bosses/harubang/index.html'),
        tewak: page('bosses/tewak/index.html'),
        dongbaek: page('bosses/dongbaek/index.html'),
        gamgyul: page('bosses/gamgyul/index.html'),
        hallasan: page('bosses/hallasan/index.html'),
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
