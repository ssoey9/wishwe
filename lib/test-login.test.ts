import { describe, expect, it } from "vitest";
import { isTestLoginEnabled } from "./test-login";

describe("FR-01 테스트용 이메일 로그인", () => {
  it("FR-01 실서비스 빌드에서는 테스트 로그인이 꺼진다", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isTestLoginEnabled({ NODE_ENV: "production", ENABLE_TEST_LOGIN: "false" })).toBe(false);
    expect(isTestLoginEnabled({})).toBe(false);
  });

  it("FR-01 Vercel 실서비스 배포에서는 값을 켜 두어도 꺼진다", () => {
    expect(
      isTestLoginEnabled({ NODE_ENV: "production", VERCEL_ENV: "production", ENABLE_TEST_LOGIN: "true" }),
    ).toBe(false);
  });

  it("FR-01 개발 서버와 ENABLE_TEST_LOGIN=true인 테스트 빌드에서는 켜진다", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isTestLoginEnabled({ NODE_ENV: "production", ENABLE_TEST_LOGIN: "true" })).toBe(true);
  });
});
