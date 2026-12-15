import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig의 "@/*"와 같은 경로 별칭(app/의 코드를 테스트할 때 필요하다).
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/[\/]$/, "") } },
  test: {
    testTimeout: 60_000, // 실제 Supabase 가입이 느릴 때 시간 초과로 실패하지 않게
    include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
  },
});
