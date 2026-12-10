// 화면 테스트(Playwright) 설정: 실제 Chrome으로 앱을 열어 버튼을 눌러 보고 결과를 확인한다.
// 실행: npm run test:e2e  (개발 서버가 이미 켜져 있으면 그걸 쓰고, 없으면 켠다)
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL: 'http://localhost:5500',
    channel: 'chrome',          // 따로 내려받은 브라우저 대신 설치된 Chrome을 쓴다
    viewport: { width: 1280, height: 800 },
    locale: 'ko-KR',
    colorScheme: 'light'
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5500',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000
  }
});
