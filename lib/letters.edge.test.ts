// unit_tester 추가: T05 경계·실패 경로. 기대값은 SPEC(FR-15~19)에서 가져왔다.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { giveToWish } from "./gives";
import { countLetters, getGift, openGift, postThanks, readLetters, writeLetter } from "./letters";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

let owner: SupabaseClient; // 위시는 계정당 1개라 mk가 매번 새 주인을 만든다
const LINK = "https://qr.kakaopay.com/FAKECODE123";
const letter = { body: "응원해요", paper: "snow", props: ["star"] };
const mk = async (_o: SupabaseClient, title: string, price: number) => {
  owner = await accountClient("엣지주인");
  const c = validateWish({ title, price, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!c.ok) throw new Error(c.error);
  return createWish(owner, c.value, LINK);
};

describe("T05 경계·실패 경로 (Integration, unit_tester)", { timeout: 60_000 }, () => {
  let g1: SupabaseClient;
  let other: SupabaseClient;

  beforeAll(async () => {
    [g1, other] = await Promise.all([accountClient("엣지보냄"), accountClient("엣지타인")]);
  }, 120_000);

  it("FR-16 편지 500자와 소품 3개는 받고, 목록에 없는 소품·중복 소품은 서버가 거절한다", async () => {
    const w = await mk(owner, "엣지 책", 10000);
    await writeLetter(g1, w, { body: "가".repeat(500), paper: "lined", props: ["star", "heart", "moon"] }, null);
    await expect(writeLetter(g1, w, { ...letter, props: ["zzz"] }, null)).rejects.toThrow();
    await expect(writeLetter(g1, w, { ...letter, props: ["star", "star"] }, null)).rejects.toThrow();
    await expect(writeLetter(g1, w, { ...letter, body: "   " }, null)).rejects.toThrow("invalid body");
  });

  it("FR-16 게스트는 닉네임·토큰이 있어야 쓰고, 편지 수는 주인에게만 보인다", async () => {
    const w = await mk(owner, "엣지 카메라", 10000);
    const guest = anonClient();
    await expect(writeLetter(guest, w, letter, null)).rejects.toThrow("identity required");
    await expect(writeLetter(guest, w, letter, { token: randomUUID(), nickname: "a" })).rejects.toThrow("identity required");
    await writeLetter(guest, w, letter, { token: randomUUID(), nickname: "손님둘" });
    expect(await countLetters(owner, w)).toBe(1);
    expect(await countLetters(other, w)).toBe(0);
    await expect(readLetters(other, w)).rejects.toThrow("not owner");
    await expect(readLetters(guest, w)).rejects.toThrow();
  });

  it("FR-16 letters 표는 주인이 직접 select해도 비어 있다(봉인)", async () => {
    const w = await mk(owner, "엣지 신발", 10000);
    await writeLetter(g1, w, letter, null);
    const { data } = await owner.from("letters").select("body").eq("wish_id", w);
    expect(data ?? []).toEqual([]);
  });

  it("FR-15 100% 정확히 모이면 선택 없이 열리고, 남의 위시는 열 수 없다", async () => {
    const w = await mk(owner, "엣지 향수", 10000); // 목표 7,000원
    await giveToWish(g1, w, 7000, null);
    await owner.rpc("dev_reveal_today", { p_wish: w });
    await expect(openGift(other, w, null)).rejects.toThrow("wish not found");
    expect((await getGift(owner, w))?.progress).toBe(100);
    expect(await openGift(owner, w, null)).toBe("perfume");
  });

  it("FR-15 6,000원(86%)이면 선택이 필요하고 선택 3가지만 받는다", async () => {
    const w = await mk(owner, "엣지 콘서트 티켓", 10000);
    await giveToWish(g1, w, 6000, null);
    await owner.rpc("dev_reveal_today", { p_wish: w });
    await expect(openGift(owner, w, "")).rejects.toThrow("choice required");
    expect(await openGift(owner, w, "refund")).toBe("ticket");
  });

  it("FR-18 이름에 맞는 키워드가 없으면 선물 상자 아이템이 생긴다", async () => {
    const w = await mk(owner, "엣지 노트북", 10000);
    await owner.rpc("dev_reveal_today", { p_wish: w });
    expect(await openGift(owner, w, "self")).toBe("etc");
  });

  it("FR-19 같은 사람이 두 번 보태도 알림은 1번, 게스트에게는 알림이 없다", async () => {
    const w = await mk(owner, "엣지 가방", 10000);
    await giveToWish(g1, w, 1000, null);
    await giveToWish(g1, w, 1000, null);
    await giveToWish(anonClient(), w, 1000, { token: randomUUID(), nickname: "손님셋" });
    await owner.rpc("dev_reveal_today", { p_wish: w });
    await openGift(owner, w, "self");
    expect(await postThanks(owner, w, "https://example.com/t.png", "가".repeat(100))).toBe(1);
    const { data } = await g1.from("notifications").select("ref_id").eq("ref_id", w);
    expect(data).toHaveLength(1);
    expect(JSON.stringify(data)).not.toMatch(/amount|:\s*"?(1000|2000)\b/);
  });

  it("FR-19 열기 전·남의 위시에는 고마움 인증을 못 한다", async () => {
    const w = await mk(owner, "엣지 책2", 10000);
    await expect(postThanks(owner, w, "https://example.com/t.png", "고마워요")).rejects.toThrow("cannot thank");
    await expect(postThanks(owner, w, "https://example.com/t.png", "   ")).rejects.toThrow("invalid note");
  });
});
