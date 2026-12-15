import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3000" },
  projects: [{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } }],
  // Runs after `npm run build` in the quality chain, so it serves the built app.
  webServer: [
    {
      command: "npm run start",
      url: "http://localhost:3000",
      // 빌드된 앱에서도 테스트용 이메일 로그인을 켠다(DEC-002). 실서비스에는 이 값이 없다.
      env: { ENABLE_TEST_LOGIN: "true" },
      reuseExistingServer: !process.env.CI,
    },
    {
      // 실서비스와 같은 조건(값 없음). 테스트 로그인이 안 보이는지 확인하는 데만 쓴다.
      command: "npm run start -- -p 3001",
      url: "http://localhost:3001",
      env: { ENABLE_TEST_LOGIN: "" },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
