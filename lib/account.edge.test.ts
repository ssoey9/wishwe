// unit_tester 추가 (Integration): .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// 기대값은 SPEC FR-01과 task T01 behavior에서 가져왔다.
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

async function signedUp() {
  const supabase = client();
  const { error } = await signUpRetry(supabase, { email: `t01u-${randomUUID()}@wishwe.test`, password: randomUUID() });
  expect(error).toBeNull();
  return supabase;
}

describe("FR-01 회원 가입 경계 (Integration, unit_tester)", () => {
  it("FR-01 닉네임은 중복을 허용하고 친구 코드는 계정마다 다르며, 남의 계정·옷장은 읽히지 않는다", async () => {
    const nickname = "가나다라마바사아자차"; // 최대 길이 10자
    const a = await signedUp();
    const b = await signedUp();
    await createAccount(a, nickname);
    await createAccount(b, nickname);
    const accountA = await getAccount(a);
    const accountB = await getAccount(b);

    expect(accountA!.nickname).toBe(nickname);
    expect(accountB!.nickname).toBe(nickname);
    expect(accountA!.id).not.toBe(accountB!.id);
    expect(accountA!.friendCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(accountB!.friendCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(accountA!.friendCode).not.toBe(accountB!.friendCode);
    expect(accountA!.closet).toEqual(["hat_01"]);
    expect(accountB!.closet).toEqual(["hat_01"]);
    expect(accountA!.hatId).toBe(1);

    // b가 읽을 수 있는 행은 자기 것뿐이다.
    const usersSeenByB = await b.from("users").select("id");
    expect(usersSeenByB.data?.map((row) => row.id)).toEqual([accountB!.id]);
    const closetSeenByB = await b.from("closet_items").select("user_id");
    expect(closetSeenByB.data?.map((row) => row.user_id)).toEqual([accountB!.id]);
  }, 60_000);

  it("FR-01 최소 길이 2자 영문·숫자 닉네임으로 가입된다", async () => {
    const supabase = await signedUp();
    await createAccount(supabase, "a1");
    expect((await getAccount(supabase))!.nickname).toBe("a1");
  }, 60_000);

  it("FR-01 서버는 11자·자모·공백·빈 값·다른 문자·줄바꿈이 붙은 닉네임을 거절하고 계정을 만들지 않는다", async () => {
    const supabase = await signedUp();
    for (const nickname of [
      "",
      "a",
      "가나다라마바사아자차카",
      "abcdefghijk",
      "ㅁㅈ",
      "민 지",
      " 민지",
      "민지 ",
      "민지\n",
      "민지\n깜고",
      "漢字",
      "１２３",
      "민지_",
      "민지😀",
    ]) {
      await expect(createAccount(supabase, nickname), JSON.stringify(nickname)).rejects.toThrow();
    }
    expect(await getAccount(supabase)).toBeNull();
    const closet = await supabase.from("closet_items").select("id");
    expect(closet.data ?? []).toEqual([]);
  }, 60_000);

  it("FR-01 가입 함수를 거치지 않고 계정·옷장을 직접 만들거나 고칠 수 없다", async () => {
    const supabase = await signedUp();
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user!.id;

    // 가입 전에 users에 직접 넣기(규칙 밖 닉네임, 내가 고른 친구 코드).
    await supabase.from("users").insert({ id: uid, nickname: "!", friend_code: "AAAAAA" });
    await supabase.from("users").insert({ id: uid, nickname: "민지", friend_code: "AAAAAA", hat_id: 99 });
    expect(await getAccount(supabase)).toBeNull();

    await createAccount(supabase, "민지");
    const before = await getAccount(supabase);

    await supabase.from("users").update({ nickname: "!" }).eq("id", uid);
    await supabase.from("users").update({ nickname: "가나다라마바사아자차카" }).eq("id", uid);
    await supabase.from("users").update({ friend_code: "ZZZZZZ" }).eq("id", uid);
    await supabase.from("users").update({ hat_id: 99 }).eq("id", uid);
    await supabase.from("closet_items").insert({ user_id: uid, item_type: "hat_02" });
    await supabase.from("closet_items").delete().eq("user_id", uid);
    await supabase.from("users").delete().eq("id", uid);

    expect(await getAccount(supabase)).toEqual(before);
    expect(before!.closet).toEqual(["hat_01"]);
  }, 60_000);
});
