// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0005_letters_gift.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { giveToWish } from "./gives";
import { getGift, countLetters, openGift, postThanks, readLetters, writeLetter } from "./letters";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

const LINK = "https://qr.kakaopay.com/FAKECODE123";
const letter = { body: "응원해요", paper: "snow", props: ["star"] };

describe("편지·선물 도착·아이템·고마움 인증 (Integration)", () => {
  let owner: SupabaseClient;
  let g1: SupabaseClient;
  let g2: SupabaseClient;
  let wishId: string; // 헤드폰, 목표 7,000원, 57%만 모인다

  beforeAll(async () => {
    [owner, g1, g2] = await Promise.all([accountClient("편지주인"), accountClient("보낸이일"), accountClient("보낸이이")]);
    const checked = validateWish({ title: "무선 헤드폰", price: 10000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
    if (!checked.ok) throw new Error(checked.error);
    wishId = await createWish(owner, checked.value, LINK);
    await giveToWish(g1, wishId, 3000, null);
    await giveToWish(g2, wishId, 1000, null);
    await writeLetter(g1, wishId, letter, null);
  }, 120_000);

  it("FR-16 서버는 잘못된 편지와 주인의 편지를 거절한다", async () => {
    await expect(writeLetter(g1, wishId, { ...letter, body: "가".repeat(501) }, null)).rejects.toThrow("invalid body");
    await expect(writeLetter(g1, wishId, { ...letter, paper: "gold" }, null)).rejects.toThrow("invalid paper");
    await expect(writeLetter(g1, wishId, { ...letter, props: ["a", "b", "c", "d"] }, null)).rejects.toThrow("invalid props");
    await expect(writeLetter(owner, wishId, letter, null)).rejects.toThrow("owner cannot write");
  });

  it("FR-16 공개일 전에는 주인이 요청해도 서버가 본문을 거절하고 편지 수만 알려 준다", async () => {
    await expect(readLetters(owner, wishId)).rejects.toThrow("sealed");
    await expect(readLetters(g1, wishId)).rejects.toThrow("not owner");
    expect(await countLetters(owner, wishId)).toBeGreaterThanOrEqual(1);
    expect(await countLetters(g2, wishId)).toBe(0);
  });

  // 이후 테스트는 순서대로 이어진다: 시계를 공개일로 맞추고(dev_reveal_today) -> 선택 -> 열기 -> 인증.
  it("FR-17 공개일 전에는 선물 상자가 열리지 않는다", async () => {
    await expect(openGift(owner, wishId, "self")).rejects.toThrow("sealed");
    expect((await getGift(owner, wishId))?.revealed).toBe(false);
    expect(await getGift(g1, wishId)).toBeNull();
  });

  it("FR-15 공개일에 100% 미만이면 선택 없이는 열리지 않는다", async () => {
    await owner.rpc("dev_reveal_today", { p_wish: wishId });
    const gift = (await getGift(owner, wishId))!;
    expect(gift).toMatchObject({ revealed: true, progress: 57, status: "active", category: "headphone" });
    await expect(openGift(owner, wishId, null)).rejects.toThrow("choice required");
    await expect(openGift(owner, wishId, "gift")).rejects.toThrow("choice required");
  });

  it("FR-16 공개일이 되면 주인은 편지 본문을 읽는다", async () => {
    expect(await readLetters(owner, wishId)).toMatchObject([{ body: "응원해요", author: "보낸이일", paper: "snow", props: ["star"] }]);
  });

  it("FR-17 시계를 공개일로 맞추면 선물 상자를 열 수 있고 함께한 친구가 보인다", async () => {
    expect(await openGift(owner, wishId, "self")).toBe("headphone");
    const gift = (await getGift(owner, wishId))!;
    expect(gift.status).toBe("revealed");
    expect(gift.friends.map((f) => f.nickname).sort()).toEqual(["보낸이이", "보낸이일"]);
    expect(JSON.stringify(gift)).not.toMatch(/3000|1000|amount/);
    await expect(openGift(owner, wishId, "self")).rejects.toThrow("wish not found");
  });

  it("FR-18 헤드폰 위시가 끝나면 옷장에 헤드폰 아이템이 1개 생긴다", async () => {
    const closet = (await getAccount(owner))!.closet;
    expect(closet.filter((item) => item === "item_headphone")).toHaveLength(1);
  });

  it("FR-19 고마움 인증 후 참여자마다 알림이 1번씩 간다", async () => {
    await expect(postThanks(g1, wishId, "https://example.com/t.png", "고마워요")).rejects.toThrow("cannot thank");
    await expect(postThanks(owner, wishId, "http://example.com/t.png", "고마워요")).rejects.toThrow("invalid image");
    await expect(postThanks(owner, wishId, "https://example.com/t.png", "가".repeat(101))).rejects.toThrow("invalid note");
    expect(await postThanks(owner, wishId, "https://example.com/t.png", "고마워요")).toBe(2);
    await expect(postThanks(owner, wishId, "https://example.com/t.png", "또")).rejects.toThrow("cannot thank");
    for (const giver of [g1, g2]) {
      const { data } = await giver.from("notifications").select("type, ref_id");
      expect(data).toEqual([{ type: "thanks", ref_id: wishId }]);
    }
    expect((await owner.from("notifications").select("id")).data).toEqual([]);
  });

  it("FR-16 테스트 전용 공개일 당기기는 로그인하지 않은 사람에게는 거절된다", async () => {
    const { error } = await anonClient().rpc("dev_reveal_today", { p_wish: wishId });
    expect(error).not.toBeNull();
  });
});
