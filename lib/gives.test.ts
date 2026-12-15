// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0004_gives.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { claimGuestGives, getGive, giveToWish } from "./gives";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish, getRoomWish, getWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

const LINK = "https://qr.kakaopay.com/FAKECODE123";
const wishValue = (price: number) => {
  const checked = validateWish({ title: "헤드폰", price, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};
const guest = () => ({ token: randomUUID(), nickname: "손님" });

describe("보태기·송금·금액 비공개 (Integration)", () => {
  let owner: SupabaseClient;
  let giver: SupabaseClient;
  let other: SupabaseClient;
  let anon: SupabaseClient;
  let wishId: string; // 목표 140,000원, 송금 링크 있음
  let noLinkId: string;

  beforeAll(async () => {
    [owner, giver, other] = await Promise.all([accountClient("보태기주인"), accountClient("보태는이"), accountClient("다른이")]);
    anon = anonClient();
    wishId = await createWish(owner, wishValue(200000), LINK);
    noLinkId = await createWish(other, wishValue(100000));
  }, 120_000);

  it("FR-12 서버는 허용 도메인이 아닌 송금 링크로 위시를 만들지 않고, 링크가 없는 위시는 보태기를 받지 않는다", async () => {
    const make = (p_pay_link: string) =>
      owner.rpc("create_wish", { p_title: "x", p_price: 20000, p_image_url: "https://example.com/a.png", p_product_url: null, p_reveal_at: addDays(kstDate(new Date()), 5), p_pay_link });
    for (const bad of ["http://qr.kakaopay.com/FAKE", "https://toss.me/fake", "https://qr.kakaopay.com.evil.test/FAKE", "https://qr.kakaopay.com@evil.test/FAKE"]) {
      expect((await make(bad)).error?.message, bad).toContain("invalid pay link");
    }
    expect((await getGive(giver, wishId, null))!.payLink).toBe(LINK);
    expect((await getGive(giver, noLinkId, null))!.payLink).toBeNull();
    await expect(giveToWish(giver, noLinkId, 5000, null)).rejects.toThrow("no pay link");
  }, 30_000);

  it("FR-11 서버는 999원·1,500원과 남은 목표보다 큰 금액을 거절한다", async () => {
    for (const amount of [999, 1500, 0, -1000]) {
      await expect(giveToWish(giver, wishId, amount, null), String(amount)).rejects.toThrow("invalid amount");
    }
    await expect(giveToWish(giver, wishId, 141000, null)).rejects.toThrow("too much");
    expect((await getGive(giver, wishId, null))!.mine).toBe(0);
  }, 30_000);

  it("FR-14 FR-13 합계 98,000원이면 진행률 70%이고, 남의 금액은 누구에게도 내려가지 않는다", async () => {
    const g = guest();
    await giveToWish(giver, wishId, 30000, null);
    await giveToWish(giver, wishId, 30000, null);
    await giveToWish(giver, wishId, 8000, null);
    await giveToWish(anon, wishId, 30000, g);

    // 진행률(%)만 보인다: 카드(로그인 전 손님, 방 안, 남)와 보태기 화면 모두
    expect((await getWish(anon, wishId))!.wish.progress).toBe(70);
    expect((await getGive(other, wishId, null))!.progress).toBe(70);
    const view = (await getGive(other, wishId, null))!;
    expect(view.mine).toBe(0); // 남이 보낸 금액은 내 기록에 없다
    expect(Object.keys(view).sort()).toEqual(["goal", "id", "isOwner", "mine", "payLink", "progress", "title"]);
    expect((await getGive(owner, wishId, null))!.mine).toBe(0); // 주인도 개별 금액을 못 본다
    // 본인은 자기 기록의 합만 본다(계정과 게스트 토큰 각각)
    expect((await getGive(giver, wishId, null))!.mine).toBe(68000);
    expect((await getGive(anon, wishId, g.token))!.mine).toBe(30000);
    expect((await getGive(anon, wishId, null))!.mine).toBe(0); // 토큰 없이는 게스트 기록도 못 본다

    // RLS: 표를 직접 읽으면 본인 것만 나온다
    const own = await giver.from("gives").select("amount");
    expect(own.error).toBeNull();
    expect(own.data!.map((r) => r.amount).sort((a, b) => a - b)).toEqual([8000, 30000, 30000]);
    expect((await other.from("gives").select("amount")).data).toEqual([]);
    expect((await owner.from("gives").select("amount")).data).toEqual([]);
    expect((await anon.from("gives").select("amount")).error).not.toBeNull();
    // 직접 쓸 수도 없다
    expect((await giver.from("gives").insert({ wish_id: wishId, giver_id: (await getAccount(giver))!.id, amount: 1000 })).error).not.toBeNull();
    expect(await getRoomWish(owner, (await getAccount(owner))!.id)).toMatchObject({ progress: 70 });
  }, 60_000);

  it("FR-30 한 위시에 하루 4번째 보태기는 계정도 게스트 토큰도 거절된다", async () => {
    const g = guest();
    for (let i = 0; i < 3; i++) await giveToWish(anon, wishId, 1000, g);
    await expect(giveToWish(anon, wishId, 1000, g)).rejects.toThrow("daily limit");
    // 계정도 3번까지다(앞 테스트에 기대지 않도록 새 계정으로 센다)
    const day = await accountClient("하루손님");
    for (let i = 0; i < 3; i++) await giveToWish(day, wishId, 1000, null);
    await expect(giveToWish(day, wishId, 1000, null)).rejects.toThrow("daily limit");
    // 다른 토큰·다른 위시는 따로 센다
    await giveToWish(anon, wishId, 1000, guest());
  }, 60_000);

  it("FR-11 FR-14 목표를 채우면 보태기가 닫히고 주인은 자기 위시에 보태지 못한다", async () => {
    await expect(giveToWish(owner, wishId, 1000, null)).rejects.toThrow("owner cannot give");
    const closing = await createWish(await accountClient("마감주인"), wishValue(10000), LINK); // 목표 7,000원
    expect(closing).toBeTruthy();
    await giveToWish(other, closing, 5000, null);
    await giveToWish(giver, closing, 2000, null);
    expect((await getGive(giver, closing, null))!.progress).toBe(100);
    await expect(giveToWish(anon, closing, 1000, guest())).rejects.toThrow("closed");
  }, 60_000);

  it("FR-02 게스트로 보탠 기록은 가입하면 계정으로 옮겨진다", async () => {
    const g = guest();
    await giveToWish(anon, wishId, 1000, g);
    const joined = await accountClient("가입한손님");
    expect((await getGive(joined, wishId, null))!.mine).toBe(0);
    expect(await claimGuestGives(joined, g.token)).toBe(1);
    expect((await getGive(joined, wishId, null))!.mine).toBe(1000);
    expect((await getGive(anon, wishId, g.token))!.mine).toBe(0); // 토큰의 기록은 옮겨졌다
    expect(await claimGuestGives(joined, g.token)).toBe(0);
    // 로그인하지 않은 사람은 옮길 수 없다
    expect((await anon.rpc("claim_guest_gives", { p_guest: g.token })).error).not.toBeNull();
  }, 60_000);
});
