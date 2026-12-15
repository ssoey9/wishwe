// unit_tester 추가: 테스트용 이메일 로그인은 개발·테스트에서만 켜진다(task T01 behavior, DEC-002, DEC-009 (4)).
import { describe, expect, it } from "vitest";
import { isTestLoginEnabled } from "./test-login";

describe("FR-01 테스트용 이메일 로그인 경계 (unit_tester)", () => {
  it("FR-01 VERCEL_ENV=production이면 개발 모드 값이 있어도 꺼진다", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "development", VERCEL_ENV: "production" })).toBe(false);
    expect(
      isTestLoginEnabled({ NODE_ENV: "development", VERCEL_ENV: "production", ENABLE_TEST_LOGIN: "true" }),
    ).toBe(false);
  });

  it("FR-01 실서비스 빌드에서 ENABLE_TEST_LOGIN이 정확히 true가 아니면 꺼진다", () => {
    for (const value of ["", "1", "TRUE", "True", "yes", "on", " true", "true ", "false", "0"]) {
      expect(isTestLoginEnabled({ NODE_ENV: "production", ENABLE_TEST_LOGIN: value }), JSON.stringify(value)).toBe(
        false,
      );
    }
  });

  it("FR-01 NODE_ENV가 test이거나 없으면 값을 켜지 않는 한 꺼진다", () => {
    expect(isTestLoginEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(isTestLoginEnabled({ VERCEL_ENV: "preview" })).toBe(false);
    expect(isTestLoginEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(false);
  });
});
