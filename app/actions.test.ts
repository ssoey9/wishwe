import { afterEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { testLogin } from "./actions";

function form() {
  const data = new FormData();
  data.set("email", "someone@wishwe.test");
  data.set("password", "password-123");
  return data;
}

describe("FR-01 테스트 로그인 서버 액션", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    createClient.mockReset();
  });

  it("FR-01 ENABLE_TEST_LOGIN이 없는 실서비스 빌드에서는 로그인 시도 없이 거절한다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_TEST_LOGIN", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);

    expect(await testLogin(null, form())).toBe("테스트 로그인은 꺼져 있어요");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("FR-01 Vercel 실서비스 배포에서는 값을 켜 두어도 로그인 시도 없이 거절한다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_TEST_LOGIN", "true");
    vi.stubEnv("VERCEL_ENV", "production");

    expect(await testLogin(null, form())).toBe("테스트 로그인은 꺼져 있어요");
    expect(createClient).not.toHaveBeenCalled();
  });
});
