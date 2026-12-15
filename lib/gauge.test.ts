// Unit(순수 함수) + Integration(.env.local의 Supabase, 0017_owner_wish_stats.sql 적용 필요).
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { giveToWish } from "./gives";
import { gaugeOf } from "./give";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish, getOwnerStats, getRoomWish, getWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

describe("위시 게이지 세 구간 (Unit)", () => {
  it("FR-08 게이지 진행률 0·70·100이면 ink·빗금·노랑 폭이 0/70/30, 49/21/30, 70/0/30이다", () => {
    expect(gaugeOf(0)).toEqual({ ink: 0, hatch: 70, owner: 30 });
    expect(gaugeOf(70)).toEqual({ ink: 49, hatch: 21, owner: 30 });
    expect(gaugeOf(100)).toEqual({ ink: 70, hatch: 0, owner: 30 });
  });

  it("FR-08 게이지 반올림 경계: 소수 첫째 자리까지 쓰고 범위를 벗어난 값은 0~100으로 자른다", () => {
    expect(gaugeOf(1)).toEqual({ ink: 0.7, hatch: 69.3, owner: 30 });
    expect(gaugeOf(99)).toEqual({ ink: 69.3, hatch: 0.7, owner: 30 });
    expect(gaugeOf(33)).toEqual({ ink: 23.1, hatch: 46.9, owner: 30 });
    expect(gaugeOf(-5)).toEqual(gaugeOf(0));
    expect(gaugeOf(150)).toEqual(gaugeOf(100));
  });
});

describe("합계·참여자 수는 주인에게만 (Integration)", () => {
  let owner: SupabaseClient;
  let giver: SupabaseClient;
  let other: SupabaseClient;
  let anon: SupabaseClient;
  let wishId: string;

  beforeAll(async () => {
    [owner, giver, other] = await Promise.all([accountClient("게이지주인"), accountClient("게이지친구"), accountClient("게이지남")]);
    anon = anonClient();
    const checked = validateWish({ title: "헤드폰", price: 200000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
    if (!checked.ok) throw new Error(checked.error);
    wishId = await createWish(owner, checked.value, "https://qr.kakaopay.com/FAKECODE123");
    for (const amount of [30000, 30000, 8000]) await giveToWish(giver, wishId, amount, null);
    await giveToWish(anon, wishId, 30000, { token: randomUUID(), nickname: "손님" });
  }, 120_000);

  it("FR-13 게이지 주인은 합계 98,000원과 서로 다른 보탠 사람 2명을 받는다", async () => {
    expect(await getOwnerStats(owner, wishId)).toEqual({ total: 98000, participants: 2 });
  }, 30_000);

  it("FR-13 게이지 다른 로그인 계정·게스트는 오류 없이 행을 받지 못한다", async () => {
    for (const c of [other, giver, anon]) {
      const res = await c.rpc("owner_wish_stats", { p_wish: wishId });
      if (c === anon) expect(res.error).not.toBeNull(); // anon은 실행 권한이 없다
      else expect(res).toMatchObject({ error: null, data: [] });
      expect(await getOwnerStats(c, wishId).catch(() => null)).toBeNull();
    }
  }, 30_000);

  it("FR-13 게이지 get_wish·get_room_wish 응답에는 합계·개별 금액이 없다", async () => {
    const wish = (await getWish(anon, wishId))!;
    const room = (await getRoomWish(owner, (await owner.auth.getUser()).data.user!.id))!;
    for (const body of [JSON.stringify(wish), JSON.stringify(room)]) {
      expect(body).not.toMatch(/98000|30000|8000|total|participants|amount/);
    }
    expect(wish.wish.progress).toBe(70);
  }, 30_000);

  it("FR-14 게이지 진행률 70%는 합계 98,000원 ÷ 목표 140,000원이다", async () => {
    expect((await getWish(other, wishId))!.wish.progress).toBe(70);
  }, 30_000);
});
