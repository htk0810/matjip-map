import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages는 /matjip-map/ 아래에 올라가므로, 파일 경로를 상대 경로(./)로 만든다
  base: './',
  // 소개 페이지(intro.html)도 배포 결과(dist)에 함께 넣는다
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        intro: 'intro.html'
      }
    }
  },
  // 예전 앱과 같은 주소(localhost:5500)를 써야 브라우저에 저장된 맛집 기록이 그대로 보인다
  server: { port: 5500, strictPort: true },
  preview: { port: 5500, strictPort: true }
});
