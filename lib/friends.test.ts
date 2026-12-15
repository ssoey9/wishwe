// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003). 0009_friends_feed.sql이 적용돼 있어야 한다.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { buildFeed } from "./feed";
import { blockUser, getFeedEvents, listFriends, requestFriend, requestFriendOfWish, respondFriend } from "./friends";
import { giveToWish } from "./gives";
import { getRoom, saveVisibility } from "./room";
import { roomAccess } from "./room-access";
import { accountClient, anonClient } from "./supabase/testing";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";

const LINK = "https://qr.kakaopay.com/FAKECODE123";
const wishValue = () => {
  const checked = validateWish({ title: "헤드폰", price: 200000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};

describe("친구와 위시 피드 (Integration)", () => {
  let a: SupabaseClient; // 위시 주인
  let b: SupabaseClient; // 피드를 보는 사람
  let c: SupabaseClient; // 친구가 아닌 사람
  let aId: string;
  let bId: string;
  let cId: string;
  let aCode: string;
  let wishId: string;

  const feed = async (who: SupabaseClient) => buildFeed(await getFeedEvents(who, null)).cards;

  beforeAll(async () => {
    [a, b, c] = await Promise.all([accountClient("주인공"), accountClient("보는이"), accountClient("남남")]);
    const [accA, accB, accC] = await Promise.all([getAccount(a), getAccount(b), getAccount(c)]);
    [aId, bId, cId, aCode] = [accA!.id, accB!.id, accC!.id, accA!.friendCode];
    wishId = await createWish(a, wishValue(), LINK);
  }, 120_000);

  it("FR-20 한쪽만 수락한 상태에서는 피드에 서로의 소식이 나오지 않고, 서로 수락하면 나온다", async () => {
    await requestFriend(b, aCode.toLowerCase());
    expect((await listFriends(b)).map((f) => [f.id, f.kind])).toEqual([[aId, "outgoing"]]);
    expect((await listFriends(a)).map((f) => [f.id, f.kind])).toEqual([[bId, "incoming"]]);
    // 요청만 간 상태: 양쪽 피드 모두 비어 있다(위시를 올린 소식이 있어도 b에게 가지 않는다).
    expect(await feed(b)).toEqual([]);
    expect(await feed(a)).toEqual([]);
    // 같은 요청을 다시 보내도 그대로다. 받은 사람은 수락 전에 요청한 사람의 소식을 보지 못한다.
    await requestFriend(b, aCode);
    expect(await feed(b)).toEqual([]);

    await respondFriend(a, bId, true);
    expect((await listFriends(b)).map((f) => f.kind)).toEqual(["friend"]);
    const cards = await feed(b);
    expect(cards.map((card) => card.text)).toEqual(["주인공님이 새 위시를 올렸어요"]);
    // 내 소식은 내 피드에 없다.
    expect(await feed(a)).toEqual([]);
  }, 60_000);

  it("FR-20 서로 요청하면 바로 친구가 되고, 이미 친구거나 나 자신·없는 코드는 거절한다", async () => {
    await expect(requestFriend(b, aCode)).rejects.toThrow("already friends");
    await expect(requestFriend(a, (await getAccount(a))!.friendCode)).rejects.toThrow("invalid target");
    await expect(requestFriend(a, "ZZZZZZ")).rejects.toThrow("unknown code");
    await expect(requestFriend(anonClient(), aCode)).rejects.toThrow();
    // c가 a에게 요청하고 a가 같은 사람에게 요청하면 수락이다.
    await requestFriend(c, aCode);
    await requestFriend(a, (await getAccount(c))!.friendCode);
    expect((await listFriends(c)).map((f) => f.kind)).toEqual(["friend"]);
  }, 60_000);

  it("FR-21 같은 위시에 1시간 안에 4명이 보태면 카드 1장으로 묶이고 피드 어디에도 금액이 없다", async () => {
    await giveToWish(c, wishId, 30000, null);
    for (const nickname of ["하늘", "바다", "구름"]) await giveToWish(anonClient(), wishId, 30000, { token: randomUUID(), nickname });
    const events = await getFeedEvents(b, null);
    const cards = buildFeed(events).cards;
    // 보태기 4번은 카드 1장이다. 4번째에 70%를 넘어 그 소식이 한 장 더 있지만 금액은 없다.
    expect(cards.map((card) => card.text).sort()).toEqual(["구름 외 3명이 보탰어요", "주인공님의 위시가 70%를 채웠어요", "주인공님이 새 위시를 올렸어요"].sort());
    expect(events.filter((e) => e.type === "gave")).toHaveLength(4);
    expect(JSON.stringify(events)).not.toMatch(/amount/);
    const raw = await b.rpc("get_feed");
    expect(Object.keys(raw.data[0]).sort()).toEqual(["actor_name", "created_at", "face", "hat_id", "id", "owner_id", "owner_name", "type", "wish_id", "wish_title"]);
    // 표를 직접 읽을 수는 없다.
    expect((await b.from("feed_events").select("*")).data ?? []).toEqual([]);
    expect((await b.from("friendships").select("*")).data ?? []).toEqual([]);
  }, 60_000);

  it("FR-21 피드 읽기는 로그인한 계정만 되고, 친구가 아닌 사람의 소식은 보이지 않는다", async () => {
    expect((await anonClient().rpc("get_feed")).error).not.toBeNull();
    const d = await accountClient("제삼자");
    expect(await feed(d)).toEqual([]);
  }, 60_000);

  it("FR-20 서버가 친구에게 방을 내려 주는지는 공개 범위 판단(roomAccess)과 같다", async () => {
    await saveVisibility(a, "friends");
    expect(await getRoom(b, aId)).not.toBeNull();
    expect(roomAccess("friends", "friend")).toBe("room");
  }, 30_000);

  it("FR-20 보태기 뒤 '친구 맺기' 제안은 위시 주인에게 요청이 간다", async () => {
    const e = await accountClient("제안받이");
    await requestFriendOfWish(e, wishId);
    expect((await listFriends(a)).filter((f) => f.kind === "incoming").map((f) => f.nickname)).toEqual(["제안받이"]);
    await expect(requestFriendOfWish(a, wishId)).rejects.toThrow("invalid target");
    await expect(requestFriendOfWish(e, randomUUID())).rejects.toThrow("wish not found");
  }, 60_000);

  it("FR-20 차단하면 친구 사이가 끊겨 피드와 방이 닫히고, 차단된 사람은 다시 요청할 수 없다", async () => {
    await blockUser(a, bId);
    expect(await feed(b)).toEqual([]);
    expect(await getRoom(b, aId)).toBeNull();
    expect((await listFriends(a)).map((f) => f.id)).not.toContain(bId);
    expect((await listFriends(b)).map((f) => f.id)).not.toContain(aId);
    await expect(requestFriend(b, aCode)).rejects.toThrow("blocked");
    await expect(blockUser(a, aId)).rejects.toThrow();
    await expect(respondFriend(a, cId, true)).rejects.toThrow("no request");
  }, 60_000);
});
