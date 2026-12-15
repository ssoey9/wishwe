// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0001_accounts.sql이 적용돼 있어야 한다.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { createAccount, getAccount } from "./account";
import { signUpRetry } from "./supabase/testing";

beforeAll(() => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) process.loadEnvFile(".env.local");
});

function client() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
}

describe("FR-01 회원 가입 (Integration)", () => {
  const email = `t01-${randomUUID()}@wishwe.test`;
  const password = randomUUID();

  it("FR-01 가입하면 닉네임·친구 코드 6자리·깜고·방·옷장·기본 모자 No.01이 생기고, 로그아웃 후 다시 로그인해도 그대로다", async () => {
    const first = client();
    const signUp = await signUpRetry(first, { email, password });
    expect(signUp.error).toBeNull();
    expect(await getAccount(first)).toBeNull();

    await createAccount(first, "테스트깜고");
    const created = await getAccount(first);
    expect(created).toMatchObject({
      nickname: "테스트깜고",
      face: "default",
      hatId: 1,
      room: { bg: 1, light: 1, pose: 1 },
      visibility: "friends",
      closet: ["hat_01"],
    });
    expect(created!.friendCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    // 가입을 한 번 더 불러도 계정과 모자가 늘지 않는다.
    await createAccount(first, "다른이름");
    expect(await getAccount(first)).toEqual(created);

    // 로그인하지 않은 사람은 가입할 수 없고 이 계정을 읽지도 못한다.
    const anon = client();
    await expect(createAccount(anon, "손님")).rejects.toThrow();
    expect((await anon.from("users").select("id")).data ?? []).toEqual([]);

    await first.auth.signOut();
    expect(await getAccount(first)).toBeNull();

    const second = client();
    const signIn = await second.auth.signInWithPassword({ email, password });
    expect(signIn.error).toBeNull();
    expect(await getAccount(second)).toEqual(created);
  }, 30_000);

  it("FR-01 규칙에 맞지 않는 닉네임은 서버가 거절한다", async () => {
    const supabase = client();
    const signUp = await signUpRetry(supabase, { email: `t01-${randomUUID()}@wishwe.test`, password });
    expect(signUp.error).toBeNull();
    await expect(createAccount(supabase, "민")).rejects.toThrow();
    await expect(createAccount(supabase, "민지!")).rejects.toThrow();
    expect(await getAccount(supabase)).toBeNull();
  }, 30_000);
});
