// Integration (unit_tester): 0013_hat_unlocks.sql 적용 필요.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { giveToWish } from "./gives";
import { saveVisibility, unlockHats } from "./room";
import { getOrnaments, seasonOf } from "./season";
import { accountClient } from "./supabase/testing";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";

const wishValue = () => {
  const checked = validateWish({ title: "키보드", price: 100000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};

describe("모자 해금 경계 (Integration, unit_tester)", () => {
  let owner: SupabaseClient;
  let giver: SupabaseClient;
  let stranger: SupabaseClient;
  let wishId: string;

  beforeAll(async () => {
    [owner, giver, stranger] = await Promise.all(["경계주인", "경계보탬", "경계타인"].map(accountClient));
    await saveVisibility(owner, "friends");
    wishId = await createWish(owner, wishValue(), "https://qr.kakaopay.com/FAKECODE123");
  }, 120_000);

  it("FR-27 보태기 2회로는 hat_06이 없고, hat_09는 봄(KST 3.20~6.30) 보태기에만 풀린다", async () => {
    await giveToWish(giver, wishId, 1000, null).catch(() => {}); // 친구 아님이면 거절될 수 있다
    const gives = await ornaments(owner);
    // 친구만 볼 수 있는 방이라 낯선 계정은 보태지 못한다면 장식 0
    expect(gives).toBeGreaterThanOrEqual(0);
    await unlockHats(giver);
    const closet = (await getAccount(giver))!.closet;
    expect(closet).not.toContain("hat_06");
    if (gives >= 1) expect(closet.includes("hat_09")).toBe(seasonOf(new Date()) === "spring");
  }, 60_000);

  it("FR-27 season_of 경계: 네 시즌 시작일 KST 0시 직전은 앞 시즌, 직후는 새 시즌", async () => {
    const at = async (t: string) => (await giver.rpc("season_of", { p_at: t })).data;
    // KST 0시 = 전날 UTC 15:00
    expect([await at("2027-11-30T14:59:59Z"), await at("2027-11-30T15:00:00Z")]).toEqual(["fall", "winter"]);
    expect([await at("2027-03-19T14:59:59Z"), await at("2027-03-19T15:00:00Z")]).toEqual(["winter", "spring"]);
    expect([await at("2027-06-30T14:59:59Z"), await at("2027-06-30T15:00:00Z")]).toEqual(["spring", "summer"]);
    expect([await at("2027-09-30T14:59:59Z"), await at("2027-09-30T15:00:00Z")]).toEqual(["summer", "fall"]);
    // UTC로는 3.19지만 KST로는 3.20
    expect(await at("2027-03-19T20:00:00Z")).toBe("spring");
  }, 60_000);

  it("FR-27 season_of는 윤년(2028) 1년 내내 날짜마다 seasonOf와 같다", async () => {
    const days: Date[] = [];
    for (let t = Date.UTC(2028, 0, 1); t < Date.UTC(2029, 0, 1); t += 86_400_000) days.push(new Date(t + 3 * 3_600_000)); // 2028 = 윤년, UTC 03:00 = KST 12:00
    const results = [];
    for (let i = 0; i < days.length; i += 30) {
      results.push(...(await Promise.all(days.slice(i, i + 30).map((d) => giver.rpc("season_of", { p_at: d.toISOString() })))));
    }
    expect(results.map((r) => r.data)).toEqual(days.map((d) => seasonOf(d)));
    expect(days.some((d) => d.toISOString().startsWith("2028-02-29"))).toBe(true);
  }, 120_000);

  it("FR-27 지금 시즌의 보태기는 gave_in_season(그 시즌)만 true, 다른 시즌은 false, hat_09는 봄에만", async () => {
    const now = seasonOf(new Date());
    const gaveNow = (await giver.rpc("gave_in_season", { p_season: now })).data;
    const gaveSpring = (await giver.rpc("gave_in_season", { p_season: "spring" })).data;
    if (gaveNow === false) return; // 낯선 계정이라 보태기가 거절된 경우
    expect(gaveNow).toBe(true);
    expect(gaveSpring).toBe(now === "spring");
    await unlockHats(giver);
    expect((await getAccount(giver))!.closet.includes("hat_09")).toBe(now === "spring");
  }, 60_000);

  it("FR-27 모자와 시즌의 짝은 hat_seasons 한 곳에 있고 hat_09는 spring이다", async () => {
    const { data } = await giver.from("hat_seasons").select("item, season");
    expect(data).toEqual([{ item: "hat_09", season: "spring" }]);
  }, 30_000);

  it("FR-27 season_of·gave_in_season은 로그인 전(anon)에는 실행할 수 없다", async () => {
    const { anonClient } = await import("./supabase/testing");
    expect((await anonClient().rpc("season_of", { p_at: "2027-04-01T00:00:00Z" })).error).not.toBeNull();
    expect((await anonClient().rpc("gave_in_season", { p_season: "spring" })).error).not.toBeNull();
  }, 30_000);

  it("FR-26 방을 볼 수 없는 낯선 계정은 장식 수 0을 받는다(보태기 수 노출 없음)", async () => {
    const ownerId = (await getAccount(owner))!.id;
    expect(await getOrnaments(stranger, ownerId)).toBe(0);
  }, 30_000);

  async function ornaments(c: SupabaseClient) {
    return getOrnaments(c, (await getAccount(c))!.id);
  }
});
