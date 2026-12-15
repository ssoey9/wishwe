// unit_tester 추가: 서버 액션의 실패 경로와 게스트 쿠키(task T01 behavior, SPEC FR-01, DEC-002).
// redirect는 실제 Next처럼 던지게 해서, 넘어간 뒤의 코드가 돌지 않는 것까지 본다.
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAccount: vi.fn(),
  getAccount: vi.fn(),
  cookieGet: vi.fn(),
  cookieSet: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/account", () => ({ createAccount: mocks.createAccount, getAccount: mocks.getAccount }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.cookieGet, set: mocks.cookieSet }),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { enterGuest, signUpWithNickname, testLogin } from "./actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RULE = "닉네임은 한글·영문·숫자 2~10자로 적어 주세요";
const TOKEN = "3f2b8c1e-0d4a-4b6f-9a7e-5c1d2e3f4a5b";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const mock of Object.values(mocks)) mock.mockReset();
});

describe("FR-01 테스트 로그인 서버 액션 경계 (unit_tester)", () => {
  const login = form({ email: "someone@wishwe.test", password: "password-123" });

  it("FR-01 실서비스 빌드에서 ENABLE_TEST_LOGIN이 정확히 true가 아니면 로그인 시도 없이 거절한다", async () => {
    for (const value of ["", "1", "TRUE", "yes", "false", " true"]) {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("VERCEL_ENV", undefined);
      vi.stubEnv("ENABLE_TEST_LOGIN", value);
      expect(await testLogin(null, login), JSON.stringify(value)).toBe("테스트 로그인은 꺼져 있어요");
    }
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("FR-01 Vercel 실서비스 배포는 개발 모드 값이 섞여 있어도 거절한다", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("ENABLE_TEST_LOGIN", "true");
    expect(await testLogin(null, login)).toBe("테스트 로그인은 꺼져 있어요");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("FR-01 켜져 있을 때 계정이 아직 없으면 /welcome으로, 있으면 /로 보낸다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("ENABLE_TEST_LOGIN", "true");
    const signInWithPassword = vi.fn().mockResolvedValue({ error: null });
    const signUp = vi.fn();
    mocks.createClient.mockResolvedValue({ auth: { signInWithPassword, signUp } });

    mocks.getAccount.mockResolvedValue(null);
    await expect(testLogin(null, login)).rejects.toThrow("REDIRECT:/welcome");
    mocks.getAccount.mockResolvedValue({ id: "u1" });
    await expect(testLogin(null, login)).rejects.toThrow(/^REDIRECT:\/$/);
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "someone@wishwe.test", password: "password-123" });
    expect(signUp).not.toHaveBeenCalled();
  });

  it("FR-01 켜져 있어도 로그인·가입이 모두 실패하면 안내 문구를 돌려주고 넘어가지 않는다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("ENABLE_TEST_LOGIN", "true");
    mocks.createClient.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({ error: { message: "bad" } }),
        signUp: vi.fn().mockResolvedValue({ error: { message: "bad" }, data: { session: null } }),
      },
    });
    expect(await testLogin(null, login)).toBe("로그인하지 못했어요");
    expect(mocks.getAccount).not.toHaveBeenCalled();
  });
});

describe("FR-01 가입 서버 액션 경계 (unit_tester)", () => {
  it("FR-01 규칙 밖 닉네임(1자·11자·특수문자·자모·빈 값·없음)은 DB에 가지 않고 거절한다", async () => {
    for (const nickname of ["민", "a", "가나다라마바사아자차카", "abcdefghijk", "민지!", "ㅁㅈ", "민 지", "", "   "]) {
      expect(await signUpWithNickname(null, form({ nickname })), JSON.stringify(nickname)).toBe(RULE);
    }
    expect(await signUpWithNickname(null, new FormData())).toBe(RULE);
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.createAccount).not.toHaveBeenCalled();
  });

  it("FR-01 경계 길이 2자·10자 닉네임은 가입 함수로 넘어가고 /로 보낸다", async () => {
    mocks.createClient.mockResolvedValue({ auth: { getClaims: async () => ({ data: { claims: { sub: "u1" } } }) } });
    for (const nickname of ["민지", "a1", "가나다라마바사아자차", "abcdefghij"]) {
      await expect(signUpWithNickname(null, form({ nickname }))).rejects.toThrow(/^REDIRECT:\/$/);
      expect(mocks.createAccount).toHaveBeenLastCalledWith(expect.anything(), nickname);
    }
  });

  it("FR-01 로그인하지 않은 사람은 가입하지 못하고 /login으로 간다", async () => {
    mocks.createClient.mockResolvedValue({ auth: { getClaims: async () => ({ data: null }) } });
    await expect(signUpWithNickname(null, form({ nickname: "민지" }))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.createAccount).not.toHaveBeenCalled();
  });
});

describe("FR-01 게스트 진입 서버 액션 (unit_tester)", () => {
  it("FR-01 게스트는 닉네임만으로 들어오고 기기에 토큰이 든 쿠키가 저장된다(로그인·DB 없이)", async () => {
    mocks.cookieGet.mockReturnValue(undefined);
    await expect(enterGuest(null, form({ nickname: " 하늘 " }))).rejects.toThrow(/^REDIRECT:\/$/);

    expect(mocks.cookieSet).toHaveBeenCalledTimes(1);
    const [name, value, options] = mocks.cookieSet.mock.calls[0];
    expect(name).toBe("wishwe_guest");
    const guest = JSON.parse(value);
    expect(guest.nickname).toBe("하늘");
    expect(guest.token).toMatch(UUID);
    expect(Object.keys(guest).sort()).toEqual(["nickname", "token"]);
    expect(options.httpOnly).toBe(true);
    expect(options.path).toBe("/");
    expect(options.maxAge).toBeGreaterThanOrEqual(60 * 60 * 24 * 30);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("FR-01 이미 토큰이 있는 기기는 닉네임을 바꿔 들어와도 토큰이 그대로다", async () => {
    mocks.cookieGet.mockReturnValue({ value: JSON.stringify({ token: TOKEN, nickname: "하늘" }) });
    await expect(enterGuest(null, form({ nickname: "구름" }))).rejects.toThrow(/^REDIRECT:\/$/);
    expect(JSON.parse(mocks.cookieSet.mock.calls[0][1])).toEqual({ token: TOKEN, nickname: "구름" });
  });

  it("FR-01 손댄 쿠키의 토큰은 이어 쓰지 않고 새 토큰을 준다", async () => {
    mocks.cookieGet.mockReturnValue({ value: JSON.stringify({ token: "admin", nickname: "하늘" }) });
    await expect(enterGuest(null, form({ nickname: "구름" }))).rejects.toThrow(/^REDIRECT:\/$/);
    const guest = JSON.parse(mocks.cookieSet.mock.calls[0][1]);
    expect(guest.token).toMatch(UUID);
    expect(guest.token).not.toBe("admin");
  });

  it("FR-01 규칙 밖 닉네임으로는 들어오지 못하고 쿠키도 저장되지 않는다", async () => {
    for (const nickname of ["하", "가나다라마바사아자차카", "하 늘", "하늘!", "<b>a</b>", ""]) {
      expect(await enterGuest(null, form({ nickname })), JSON.stringify(nickname)).toBe(RULE);
    }
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });
});
