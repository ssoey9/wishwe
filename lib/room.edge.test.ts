// unit_tester 추가 (Integration): .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// 기대값은 SPEC FR-03·05·06·25·27, SPEC 9.1(서버에서 한 번 더 검사), DEC-020(남에게는 방을 그리는 값만)에서 가져왔다.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getAccount } from "./account";
import { toLook } from "./look";
import { getRoom, saveChoice, saveFace, saveVisibility } from "./room";
import { accountClient, anonClient, signUpRetry } from "./supabase/testing";

describe("내 방 = 프로필 경계 (Integration, unit_tester)", () => {
  let owner: SupabaseClient; // 방 주인. 가입만 하고 아무것도 바꾸지 않은 상태로 시작한다
  let other: SupabaseClient; // 친구가 아닌 계정
  let pending: SupabaseClient; // 로그인만 하고 가입(닉네임)을 마치지 않은 사람
  let anon: SupabaseClient; // 로그인하지 않은 사람
  let ownerId: string;

  const mine = async () => (await getAccount(owner))!;

  beforeAll(async () => {
    [owner, other] = await Promise.all([accountClient("새방주인"), accountClient("지나가는이")]);
    pending = anonClient();
    const { error } = await signUpRetry(pending, { email: `t02u-${randomUUID()}@wishwe.test`, password: randomUUID() });
    if (error) throw new Error(error.message);
    anon = anonClient();
    ownerId = (await mine()).id;
  }, 60_000);

  it("FR-06 새로 가입한 방은 기본이 '친구만'이다: 공개 범위를 한 번도 바꾸지 않아도 주인 말고는 아무에게도 내려 주지 않는다", async () => {
    expect((await mine()).visibility).toBe("friends");
    expect(await getRoom(other, ownerId)).toBeNull();
    expect(await getRoom(pending, ownerId)).toBeNull();
    expect(await getRoom(anon, ownerId)).toBeNull();
    for (const client of [other, pending]) {
      const direct = await client.rpc("get_room", { p_owner: ownerId });
      expect(direct.error).toBeNull();
      expect(direct.data).toEqual([]);
    }
    // 주인에게는 가입 때의 기본 모습 그대로 보인다.
    expect(await getRoom(owner, ownerId)).toEqual({ nickname: "새방주인", look: { face: "default", hatId: 1, bg: 1, pose: 1 } });
  }, 30_000);

  it("FR-06 로그인하지 않은 사람은 방을 읽고 고치는 함수 넷을 실행할 수 없다", async () => {
    const calls = await Promise.all([
      anon.rpc("get_room", { p_owner: ownerId }),
      anon.rpc("save_room", { p_hat_id: 1, p_bg: 1, p_pose: 1 }),
      anon.rpc("save_face", { p_face: "default" }),
      anon.rpc("save_visibility", { p_visibility: "link" }),
    ]);
    for (const [i, { data, error }] of calls.entries()) {
      expect(error, `함수 ${i}`).not.toBeNull();
      expect(data ?? [], `함수 ${i}`).toEqual([]);
    }
  }, 30_000);

  it("FR-05 로그인만 하고 가입을 마치지 않은 사람에게는 방이 없어 꾸미기·표정·공개 범위 저장이 거절된다", async () => {
    await expect(saveChoice(pending, { hatId: 2, bg: 2, pose: 2 })).rejects.toThrow();
    await expect(saveFace(pending, "hehe")).rejects.toThrow();
    await expect(saveVisibility(pending, "link")).rejects.toThrow();
    expect(await getAccount(pending)).toBeNull();
  }, 30_000);

  it("FR-05 옷장에 직접 넣어 잠긴 모자를 풀 수 없다 (FR-27 잠김 4종)", async () => {
    const before = await mine();
    expect(before.closet).toEqual(["hat_01"]);
    for (const item of ["hat_06", "hat_07", "hat_08", "hat_09"]) {
      await owner.from("closet_items").insert({ user_id: ownerId, item_type: item });
      await owner.from("closet_items").upsert({ user_id: ownerId, item_type: item });
    }
    for (const hatId of [6, 7, 8, 9]) {
      await expect(saveChoice(owner, { hatId, bg: 1, pose: 1 }), `hat ${hatId}`).rejects.toThrow();
    }
    expect(await mine()).toEqual(before);
  }, 30_000);

  it("FR-05 서버는 정수가 아닌 값, 음수, 아주 큰 수, 빠진 값을 거절하고 방을 바꾸지 않는다", async () => {
    const before = await mine();
    const good = { p_hat_id: 2, p_bg: 2, p_pose: 2 };
    const requests: Record<string, unknown>[] = [
      { ...good, p_hat_id: 1.5 },
      { ...good, p_bg: 2.5 },
      { ...good, p_pose: 1.5 },
      { ...good, p_hat_id: -1 },
      { ...good, p_bg: -1 },
      { ...good, p_pose: -1 },
      { ...good, p_hat_id: 2147483648 },
      { ...good, p_bg: 99999999999 },
      { ...good, p_hat_id: "모자" },
      { ...good, p_bg: "" },
      { ...good, p_pose: "앉기" },
      { p_hat_id: 2, p_bg: 2 },
      { p_hat_id: 2 },
      {},
    ];
    for (const bad of requests) {
      const { error } = await owner.rpc("save_room", bad);
      expect(error, JSON.stringify(bad)).not.toBeNull();
    }
    expect(await mine()).toEqual(before);
  }, 60_000);

  it("FR-03 배경 4가지·포즈 3가지·기본 모자 5종 어느 것을 저장해도 홈과 남이 보는 방이 같고, 다시 읽어도 그대로다", async () => {
    await saveVisibility(owner, "link"); // 친구 기능(T06) 전이라, 남이 볼 수 있는 방으로 확인한다
    for (const [hatId, bg, pose] of [
      [1, 1, 1],
      [2, 2, 2],
      [3, 3, 3],
      [4, 4, 1],
      [5, 1, 2],
    ]) {
      await saveChoice(owner, { hatId, bg, pose });
      const home = await mine();
      expect(toLook(home)).toEqual({ face: "default", hatId, bg, pose });
      expect(home.room).toEqual({ bg, light: bg, pose }); // 배경과 조명은 한 쌍
      const seen = await getRoom(other, ownerId);
      expect(seen).toEqual({ nickname: "새방주인", look: toLook(home) });
      // 새로고침: 다시 읽어도 같다.
      expect(toLook(await mine())).toEqual(toLook(home));
      expect(await getRoom(owner, ownerId)).toEqual(seen);
    }
  }, 60_000);

  it("FR-06 '링크가 있는 사람' 방이어도 친구 코드·옷장·공개 범위는 남에게 내려가지 않는다", async () => {
    await saveVisibility(owner, "link");
    const me = await mine();
    const { data, error } = await other.rpc("get_room", { p_owner: ownerId });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    const payload = JSON.stringify(data);
    expect(payload).not.toContain(me.friendCode);
    for (const word of ["friend_code", "visibility", "closet", "hat_01", "created_at"]) expect(payload, word).not.toContain(word);

    // 표를 직접 읽어도 남의 행은 없다.
    expect((await other.from("users").select("*").eq("id", ownerId)).data ?? []).toEqual([]);
    expect((await other.from("users").select("friend_code").eq("friend_code", me.friendCode)).data ?? []).toEqual([]);
    expect((await other.from("closet_items").select("*").eq("user_id", ownerId)).data ?? []).toEqual([]);
    // 함수가 정한 값 밖의 것을 골라 달라고 해도 주지 않는다.
    const extra = await other.rpc("get_room", { p_owner: ownerId }).select("nickname, friend_code");
    expect(JSON.stringify(extra.data ?? [])).not.toContain(me.friendCode);
  }, 30_000);

  it("FR-06 남의 저장은 내 방을 바꾸지 못하고, 함수를 거치지 않고 표를 직접 고쳐 공개 범위·표정을 바꿀 수도 없다", async () => {
    await saveVisibility(owner, "friends");
    const before = await mine();

    // 다른 계정이 자기 방을 저장한다.
    await saveChoice(other, { hatId: 3, bg: 4, pose: 3 });
    await saveFace(other, "heart");
    await saveVisibility(other, "link");
    // 다른 계정이 내 행을 직접 고치거나 지우려 한다.
    await other.from("users").update({ visibility: "link", face: "heart", hat_id: 3 }).eq("id", ownerId);
    await other.from("users").delete().eq("id", ownerId);
    // 주인도 함수를 거치지 않고는 못 고친다(값 검사를 건너뛸 수 없다).
    await owner.from("users").update({ visibility: "public" }).eq("id", ownerId);
    await owner.from("users").update({ visibility: "link" }).eq("id", ownerId);
    await owner.from("users").update({ face: "angry" }).eq("id", ownerId);

    expect(await mine()).toEqual(before);
    expect(await getRoom(other, ownerId)).toBeNull();
    // 다른 계정의 방은 그 계정이 저장한 대로다.
    const theirs = (await getAccount(other))!;
    expect(toLook(theirs)).toEqual({ face: "heart", hatId: 3, bg: 4, pose: 3 });
    expect(theirs.visibility).toBe("link");
  }, 30_000);

  it("FR-25 '친구만'인 방에서는 표정을 바꿔도 남에게 내려가지 않고, 표정을 바꿔도 공개 범위·모자·방은 그대로다", async () => {
    await saveVisibility(owner, "friends");
    const before = await mine();
    const next = before.face === "pout" ? "hehe" : "pout";
    await saveFace(owner, next);
    expect(await mine()).toEqual({ ...before, face: next });
    expect(await getRoom(other, ownerId)).toBeNull();
    // 방을 열면 바뀐 표정이 바로 보인다.
    await saveVisibility(owner, "link");
    expect((await getRoom(other, ownerId))!.look.face).toBe(next);
  }, 30_000);

  it("FR-25 서버는 철자·대소문자·공백이 다른 표정과 빈 값을 거절한다", async () => {
    await saveFace(owner, "sleepy");
    for (const bad of ["Default", "HEHE", "hehe ", " hehe", "default\n", "기본", "face_01", "", null]) {
      const { error } = await owner.rpc("save_face", { p_face: bad });
      expect(error, JSON.stringify(bad)).not.toBeNull();
    }
    expect((await owner.rpc("save_face", {})).error).not.toBeNull();
    expect((await mine()).face).toBe("sleepy");
  }, 30_000);

  it("FR-06 서버는 철자·대소문자·공백이 다른 공개 범위와 빈 값을 거절하고, 방은 닫힌 채다", async () => {
    await saveVisibility(owner, "friends");
    for (const bad of ["Friends", "LINK", "link ", " link", "link\n", "친구만", "all", "", null]) {
      const { error } = await owner.rpc("save_visibility", { p_visibility: bad });
      expect(error, JSON.stringify(bad)).not.toBeNull();
    }
    expect((await owner.rpc("save_visibility", {})).error).not.toBeNull();
    expect((await mine()).visibility).toBe("friends");
    expect(await getRoom(other, ownerId)).toBeNull();
  }, 30_000);
});

// DB 없이 getRoom만 본다. 가짜 클라이언트가 세션과 get_room의 응답을 정한다.
describe("FR-06 남의 방 읽기 경계 (unit_tester)", () => {
  const OWNER = "3f0c1a52-6f0e-4c56-9d1e-0a8a4b7d2c11";

  function fake(session: unknown, row: unknown, error: { message: string } | null = null) {
    const rpc = vi.fn(() => ({ maybeSingle: async () => ({ data: row, error }) }));
    const client = { auth: { getSession: async () => ({ data: { session } }) }, rpc } as unknown as SupabaseClient;
    return { client, rpc };
  }
  const openRow = { nickname: "민지", face: "hehe", hat_id: 4, room: { bg: 3, light: 3, pose: 2 } };

  it("FR-06 서버가 행을 내려 주지 않으면(닫힌 방·없는 방) 방이 없는 것으로 본다", async () => {
    expect(await getRoom(fake({ user: {} }, null).client, OWNER)).toBeNull();
  });

  it("FR-06 로그인 전이거나 주소가 계정 id 모양이 아니면 닫힌 방으로 본다", async () => {
    expect(await getRoom(fake(null, openRow).client, OWNER)).toBeNull();
    for (const id of ["", "민지", "1", "undefined", "null", `${OWNER} `, `${OWNER}/..`, `${OWNER}' or '1'='1`, "*", "%"]) {
      expect(await getRoom(fake({ user: {} }, openRow).client, id), JSON.stringify(id)).toBeNull();
    }
  });

  it("FR-06 서버 응답에 다른 값이 섞여 와도 화면으로는 닉네임과 방의 모습만 넘긴다", async () => {
    const leaky = { ...openRow, id: OWNER, friend_code: "ABC234", visibility: "link", closet_items: [{ item_type: "hat_01" }] };
    const room = await getRoom(fake({ user: {} }, leaky).client, OWNER);
    expect(room).toEqual({ nickname: "민지", look: { face: "hehe", hatId: 4, bg: 3, pose: 2 } });
    expect(JSON.stringify(room)).not.toContain("ABC234");
  });

  it("FR-06 DB가 오류를 내면 열린 방으로 그리지 않는다", async () => {
    const result = await getRoom(fake({ user: {} }, openRow, { message: "permission denied" }).client, OWNER).catch(() => null);
    expect(result).toBeNull();
  });
});
