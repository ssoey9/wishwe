// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0002_room.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { requestFriend, respondFriend } from "./friends";
import { FACES, pick, toLook, type Choice, type Face } from "./look";
import { getRoom, saveChoice, saveFace, saveVisibility } from "./room";
import { roomAccess, type Viewer, type Visibility } from "./room-access";
import { accountClient, anonClient } from "./supabase/testing";

describe("내 방 = 프로필 (Integration)", () => {
  let owner: SupabaseClient; // 방 주인
  let other: SupabaseClient; // 친구가 아닌 계정
  let friend: SupabaseClient; // 서로 수락한 친구
  let anon: SupabaseClient; // 로그인하지 않은 사람
  let ownerId: string;

  const myLook = async () => toLook((await getAccount(owner))!);

  beforeAll(async () => {
    [owner, other, friend] = await Promise.all([accountClient("방주인"), accountClient("손님"), accountClient("친구")]);
    anon = anonClient();
    const ownerAccount = (await getAccount(owner))!;
    ownerId = ownerAccount.id;
    await requestFriend(friend, ownerAccount.friendCode);
    await respondFriend(owner, (await getAccount(friend))!.id, true);
  }, 60_000);

  it("FR-05 서랍에서 고른 모자는 저장 전에는 미리보기에만 있고, 저장하면 내 방이 그 모습이 된다", async () => {
    const account = (await getAccount(owner))!;
    const saved = toLook(account);
    expect(saved).toEqual({ face: "default", hatId: 1, bg: 1, pose: 1 });

    // 고르는 즉시 미리보기는 바뀌지만 저장된 방은 그대로다.
    const preview = pick(pick(pick(saved, { hatId: 3 }, account.closet), { bg: 2 }, account.closet), { pose: 3 }, account.closet);
    expect(preview).toEqual({ face: "default", hatId: 3, bg: 2, pose: 3 });
    expect(await myLook()).toEqual(saved);

    await saveChoice(owner, preview);
    expect(await myLook()).toEqual(preview);
    // 배경과 조명은 한 쌍으로 저장된다.
    expect((await getAccount(owner))!.room).toEqual({ bg: 2, light: 2, pose: 3 });
  }, 30_000);

  it("FR-05 서버는 잠긴 모자, 범위 밖의 배경·포즈, 로그인하지 않은 저장을 거절하고 방을 바꾸지 않는다", async () => {
    const before = await myLook();
    const good: Choice = { hatId: 2, bg: 1, pose: 1 };
    for (const bad of [
      { ...good, hatId: 6 }, // 옷장에 없는 잠긴 모자
      { ...good, hatId: 9 },
      { ...good, hatId: 0 },
      { ...good, hatId: 10 },
      { ...good, bg: 0 },
      { ...good, bg: 5 },
      { ...good, pose: 0 },
      { ...good, pose: 4 },
    ]) {
      await expect(saveChoice(owner, bad), JSON.stringify(bad)).rejects.toThrow();
    }
    const nulls = await owner.rpc("save_room", { p_hat_id: null, p_bg: null, p_pose: null });
    expect(nulls.error).not.toBeNull();
    await expect(saveChoice(anon, good)).rejects.toThrow();
    // 함수를 거치지 않고 직접 고칠 수도 없다.
    await owner.from("users").update({ hat_id: 9, room: { bg: 9, light: 9, pose: 9 } }).eq("id", ownerId);
    expect(await myLook()).toEqual(before);
  }, 30_000);

  it("FR-03 꾸미기를 저장하면 홈에서 읽은 내 방과 다른 계정이 보는 내 방이 같다", async () => {
    await saveVisibility(owner, "link"); // 친구가 아닌 계정도 볼 수 있는 방으로 확인한다
    await saveChoice(owner, { hatId: 4, bg: 3, pose: 2 });

    const seen = await getRoom(other, ownerId);
    expect(seen).toEqual({ nickname: "방주인", look: await myLook() });
    expect(seen!.look).toEqual({ face: "default", hatId: 4, bg: 3, pose: 2 });

    // 다시 저장하면 남이 보는 방도 바로 따라온다.
    await saveChoice(owner, { hatId: 5, bg: 4, pose: 1 });
    expect((await getRoom(other, ownerId))!.look).toEqual(await myLook());
  }, 30_000);

  it("FR-06 '친구만'인 방은 친구가 아닌 계정과 로그인하지 않은 사람에게 서버가 내려 주지 않는다", async () => {
    await saveVisibility(owner, "friends");
    expect(await getRoom(other, ownerId)).toBeNull();
    expect(await getRoom(anon, ownerId)).toBeNull();
    expect(await getRoom(owner, ownerId)).not.toBeNull();

    // 함수를 직접 불러도, 표를 직접 읽어도 나오지 않는다.
    expect((await other.rpc("get_room", { p_owner: ownerId })).data ?? []).toEqual([]);
    expect((await anon.rpc("get_room", { p_owner: ownerId })).data ?? []).toEqual([]);
    expect((await other.from("users").select("id").eq("id", ownerId)).data ?? []).toEqual([]);
  }, 30_000);

  it("FR-06 서버가 방을 내려 주는지는 공개 범위 판단(roomAccess)과 같다", async () => {
    const viewers: [Viewer, SupabaseClient][] = [
      ["owner", owner],
      ["friend", friend],
      ["account", other],
      ["guest", anon],
    ];
    for (const visibility of ["friends", "link"] satisfies Visibility[]) {
      await saveVisibility(owner, visibility);
      expect((await getAccount(owner))!.visibility).toBe(visibility);
      for (const [viewer, client] of viewers) {
        const served = (await getRoom(client, ownerId)) !== null;
        expect(served, `${visibility} · ${viewer}`).toBe(roomAccess(visibility, viewer) === "room");
      }
    }
  }, 30_000);

  it("FR-06 남에게는 방을 그리는 값만 내려 주고, 없는 방·잘못된 주소는 닫힌 방과 구별되지 않는다", async () => {
    await saveVisibility(owner, "link");
    const { data } = await other.rpc("get_room", { p_owner: ownerId });
    expect(Object.keys(data[0]).sort()).toEqual(["face", "hat_id", "nickname", "room"]);

    expect(await getRoom(other, randomUUID())).toBeNull();
    expect(await getRoom(other, "not-a-uuid")).toBeNull();
  }, 30_000);

  it("FR-06 공개 범위는 친구만·링크 두 가지뿐이고 서버가 다시 검사한다", async () => {
    await saveVisibility(owner, "friends");
    await expect(saveVisibility(owner, "public" as Visibility)).rejects.toThrow();
    await expect(saveVisibility(anon, "link")).rejects.toThrow();
    expect((await getAccount(owner))!.visibility).toBe("friends");
  }, 30_000);

  it("FR-25 표정을 바꾸면 내 얼굴과 남이 보는 내 얼굴이 바로 바뀌고, 5종이 아닌 표정은 서버가 거절한다", async () => {
    await saveVisibility(owner, "link");
    for (const { id } of FACES) {
      await saveFace(owner, id);
      expect((await myLook()).face).toBe(id);
      expect((await getRoom(other, ownerId))!.look.face).toBe(id);
    }
    await saveFace(owner, "hehe");
    await expect(saveFace(owner, "angry" as Face)).rejects.toThrow();
    await expect(saveFace(owner, "" as Face)).rejects.toThrow();
    await expect(saveFace(anon, "heart")).rejects.toThrow();
    expect((await myLook()).face).toBe("hehe");
    // 표정을 바꿔도 모자와 방은 그대로다.
    expect(await myLook()).toEqual({ face: "hehe", hatId: 5, bg: 4, pose: 1 });
  }, 60_000);
});
