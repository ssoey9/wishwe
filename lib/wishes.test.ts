// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0003_wishes.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { fetchProductInfo } from "./product-link";
import { getRoom, saveVisibility } from "./room";
import { roomAccess } from "./room-access";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish, getRoomWish, getWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

const now = () => new Date();
const base = { title: "헤드폰", price: 200000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(now()), 5) };
const value = (over: Record<string, unknown> = {}) => {
  const checked = validateWish({ ...base, ...over }, now());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};
/** 서버만 믿게 하려고 클라이언트 검사를 건너뛰고 DB 함수에 날것으로 보낸다. */
const raw = (c: SupabaseClient, over: Record<string, unknown> = {}) =>
  c.rpc("create_wish", { p_title: "물건", p_price: 200000, p_image_url: "https://example.com/a.png", p_product_url: null, p_reveal_at: base.revealAt, ...over });

describe("위시 등록과 공유 (Integration)", () => {
  let owner: SupabaseClient;
  let other: SupabaseClient;
  let anon: SupabaseClient;
  let ownerId: string;

  beforeAll(async () => {
    [owner, other] = await Promise.all([accountClient("위시주인"), accountClient("손님")]);
    anon = anonClient();
    ownerId = (await getAccount(owner))!.id;
  }, 90_000);

  it("FR-07 서버는 가격·상품 정보·공개일이 틀린 위시와 로그인하지 않은 등록을 거절한다", async () => {
    for (const over of [
      { p_price: null }, { p_price: 9999 }, { p_price: 2000001 },
      { p_image_url: null, p_product_url: null }, // 사진도 링크도 없다
      { p_image_url: "http://example.com/a.png" }, // https가 아니다
      { p_title: "  " },
      { p_reveal_at: kstDate(now()) }, // 오늘
      { p_reveal_at: addDays(kstDate(now()), 61) },
      { p_reveal_at: null },
    ]) {
      expect((await raw(owner, over)).error, JSON.stringify(over)).not.toBeNull();
    }
    expect((await raw(anon)).error).not.toBeNull();
    // 함수를 거치지 않고 직접 넣을 수도 없다
    const direct = await owner.from("wishes").insert({ owner_id: ownerId, title: "x", price: 20000, goal: 14000, image_url: "https://a.com/x.png", reveal_at: base.revealAt });
    expect(direct.error).not.toBeNull();
    expect(await getRoomWish(owner, ownerId)).toBeNull();
  }, 30_000);

  it("FR-07 FR-08 등록하면 목표가 서버에서 계산되고, 진행 중 위시는 1인 1개다", async () => {
    const id = await createWish(owner, value());
    const card = (await getRoomWish(owner, ownerId))!;
    expect(card).toMatchObject({ id, title: "헤드폰", price: 200000, goal: 140000 });
    // 클라이언트가 보낸 목표는 받지 않는다: 99,000원은 어떻게 보내도 70,000원
    expect((await getWish(owner, id))!.wish.goal).toBe(140000);
    await expect(createWish(owner, value())).rejects.toThrow("active wish exists");
    // 다른 사람은 따로 하나를 가질 수 있다
    expect(typeof (await createWish(other, value({ price: 99000 })))).toBe("string");
    const otherId = (await getAccount(other))!.id;
    expect((await getRoomWish(other, otherId))!.goal).toBe(70000);
  }, 30_000);

  it("FR-10 FR-06 '친구만'인 방도 공유 링크로 들어오면 위시 카드와 방을 보고, 방 주소로는 닫혀 있다", async () => {
    const id = (await getRoomWish(owner, ownerId))!.id;
    // 규칙(TS)과 DB가 같다: 공유 링크로 들어온 게스트는 '친구만' 방에서도 위시 카드까지 본다
    expect(roomAccess("friends", "guest", true)).toBe("wish");
    expect(roomAccess("friends", "guest", false)).toBe("closed");

    const viaLink = await getWish(anon, id); // 로그인하지 않은 사람
    expect(viaLink?.wish).toMatchObject({ id, title: "헤드폰", goal: 140000 });
    expect(viaLink?.nickname).toBe("위시주인");
    expect(viaLink?.look).toEqual({ face: "default", hatId: 1, bg: 1, pose: 1 });
    // 방을 그리는 값과 카드만 내려온다: 친구 코드·옷장·공개 범위·주인 id가 없다
    expect(Object.keys(viaLink!).sort()).toEqual(["look", "nickname", "wish"]);
    expect(Object.keys(viaLink!.wish).sort()).toEqual(["goal", "id", "imageUrl", "price", "progress", "revealAt", "title"]);
    expect((await getWish(other, id))?.wish.id).toBe(id);

    // 방 주소로는 여전히 닫혀 있고, 방 안의 위시 카드도 못 본다
    expect(await getRoom(other, ownerId)).toBeNull();
    expect(await getRoomWish(other, ownerId)).toBeNull();
    expect(await getRoomWish(anon, ownerId)).toBeNull();
    // 공개 범위를 링크로 바꾸면 방 안에서도 카드가 보인다
    await saveVisibility(owner, "link");
    expect((await getRoomWish(other, ownerId))?.id).toBe(id);
    await saveVisibility(owner, "friends");
  }, 30_000);

  it("FR-10 없는 위시와 잘못된 주소는 null이다", async () => {
    expect(await getWish(anon, "00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await getWish(anon, "not-a-uuid")).toBeNull();
  });

  it("FR-09 링크 가져오기가 실패해도 직접 입력한 값으로 위시를 만들 수 있다", async () => {
    const failing = async () => { throw new Error("network"); };
    expect(await fetchProductInfo("https://shop.example.com/p/1", { fetch: failing, lookup: async () => ["93.184.216.34"] })).toBeNull();

    const third = await accountClient("직접입력");
    const id = await createWish(third, value({ title: "마라톤 참가권", price: 80000, imageUrl: "", productUrl: "https://shop.example.com/p/1" }));
    expect((await getWish(anon, id))!.wish).toMatchObject({ title: "마라톤 참가권", price: 80000, goal: 56000 });
  }, 60_000);
});
