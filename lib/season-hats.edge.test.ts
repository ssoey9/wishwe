// Integration (unit_tester): 0015·0016 적용 필요. 시즌 일반화(T12)의 빠진 사례.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { giveToWish } from "./gives";
import { saveVisibility, unlockHats } from "./room";
import { seasonOf } from "./season";
import { accountClient } from "./supabase/testing";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";

const wishValue = () => {
  const checked = validateWish({ title: "마우스", price: 100000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};

describe("시즌 한정 모자 일반화 (Integration, unit_tester)", () => {
  let giver: SupabaseClient;
  let idle: SupabaseClient;
  const seasons = ["winter", "spring", "summer", "fall"];

  beforeAll(async () => {
    let owner: SupabaseClient;
    [owner, giver, idle] = await Promise.all(["시즌주인", "시즌보탬", "시즌무보탬"].map(accountClient));
    await saveVisibility(owner, "link");
    const wishId = await createWish(owner, wishValue(), "https://qr.kakaopay.com/FAKECODE123");
    await giveToWish(giver, wishId, 1000, null);
  }, 120_000);

  it("FR-27 실제 보태기 뒤 gave_in_season은 지금 시즌만 true이고 다른 세 시즌은 false다", async () => {
    const now = seasonOf(new Date());
    for (const s of seasons) expect((await giver.rpc("gave_in_season", { p_season: s })).data).toBe(s === now);
  }, 60_000);

  it("FR-27 보태지 않은 계정과 남의 보태기는 어느 시즌도 false다(본인 기록만 본다)", async () => {
    for (const s of seasons) expect((await idle.rpc("gave_in_season", { p_season: s })).data).toBe(false);
    expect((await giver.rpc("gave_in_season", { p_season: "없는시즌" })).data).toBe(false);
  }, 60_000);

  it("FR-27 지금이 봄이 아니면 보태기만으로 hat_09가 풀리지 않는다", async () => {
    await unlockHats(giver);
    expect((await getAccount(giver))!.closet.includes("hat_09")).toBe(seasonOf(new Date()) === "spring");
    await unlockHats(idle);
    expect((await getAccount(idle))!.closet).not.toContain("hat_09");
  }, 60_000);

  it("FR-27 season_of 연말·연초와 시즌 한가운데", async () => {
    const at = async (t: string) => (await giver.rpc("season_of", { p_at: t })).data;
    expect(await at("2027-12-31T14:59:59Z")).toBe("winter"); // KST 12.31 23:59
    expect(await at("2027-12-31T15:00:00Z")).toBe("winter"); // KST 1.1
    expect(await at("2027-01-01T00:00:00Z")).toBe("winter");
    expect(await at("2027-05-01T00:00:00Z")).toBe("spring");
    expect(await at("2027-08-15T00:00:00Z")).toBe("summer");
    expect(await at("2027-10-31T00:00:00Z")).toBe("fall");
    // UTC로는 11.30이지만 KST로는 12.1
    expect(await at("2027-11-30T20:00:00Z")).toBe("winter");
  }, 60_000);

  it("FR-27 일반 계정은 hat_seasons에 짝을 쓸 수 없다", async () => {
    const ins = await giver.from("hat_seasons").insert({ item: "hat_10", season: "summer" });
    expect(ins.error).not.toBeNull();
    await giver.from("hat_seasons").update({ season: "winter" }).eq("item", "hat_09");
    const { data } = await giver.from("hat_seasons").select("item, season");
    expect(data).toEqual([{ item: "hat_09", season: "spring" }]);
  }, 30_000);
});
