// unit_tester 추가 사례 (T13). 기대값은 SPEC/task에서 가져온다.
import { describe, expect, it } from "vitest";
import { gaugeOf } from "./give";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish, getOwnerStats } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

describe("T13 게이지 추가 사례", () => {
  it("FR-08 게이지 어느 진행률에서도 ink+빗금+노랑은 100%(오차 0.1)이고 노랑은 항상 30이다", () => {
    for (let p = 0; p <= 100; p++) {
      const g = gaugeOf(p);
      expect(g.owner).toBe(30);
      expect(Math.abs(g.ink + g.hatch + g.owner - 100)).toBeLessThanOrEqual(0.1);
    }
    expect(gaugeOf(50)).toEqual({ ink: 35, hatch: 35, owner: 30 });
  });

  it("FR-13 게이지 아무도 보태지 않은 위시는 주인에게 합계 0원·0명이고 anon은 거절된다", async () => {
    const owner = await accountClient("게이지빈주인");
    const checked = validateWish({ title: "빈위시", price: 50000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
    if (!checked.ok) throw new Error(checked.error);
    const id = await createWish(owner, checked.value, "https://qr.kakaopay.com/FAKECODE123");
    expect(await getOwnerStats(owner, id)).toEqual({ total: 0, participants: 0 });
    expect((await anonClient().rpc("owner_wish_stats", { p_wish: id })).error).not.toBeNull();
    expect((await owner.rpc("owner_wish_stats", { p_wish: "00000000-0000-0000-0000-000000000000" })).data).toEqual([]);
  }, 60_000);
});
