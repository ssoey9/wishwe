// Integration: supabase/migrations/0013_hat_unlocks.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { requestFriend, respondFriend } from "./friends";
import { writeGuestbook } from "./guestbook";
import { giveToWish } from "./gives";
import { saveChoice, saveVisibility, unlockHats } from "./room";
import { getOrnaments } from "./season";
import { accountClient } from "./supabase/testing";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";

const wishValue = () => {
  const checked = validateWish({ title: "헤드폰", price: 100000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};
const closet = async (c: SupabaseClient) => (await getAccount(c))!.closet;

describe("모자 해금과 나무 장식 (Integration)", () => {
  let owner: SupabaseClient;
  let rich: SupabaseClient;
  let poor: SupabaseClient;
  let wishId: string;

  beforeAll(async () => {
    [owner, rich, poor] = await Promise.all(["해금주인", "만원씨", "오천원씨"].map(accountClient));
    await saveVisibility(owner, "link");
    wishId = await createWish(owner, wishValue(), "https://qr.kakaopay.com/FAKECODE123");
  }, 120_000);

  it("FR-27 1만 원씩 보탠 사람과 5천 원씩 보탠 사람이 같은 모자를 받고, 3회 전에는 받지 못한다", async () => {
    for (const [c, amount] of [[rich, 10000], [poor, 5000]] as const) {
      await giveToWish(c, wishId, amount, null);
      await giveToWish(c, wishId, amount, null);
      await unlockHats(c);
      expect(await closet(c)).not.toContain("hat_06");
    }
    for (const [c, amount] of [[rich, 10000], [poor, 5000]] as const) {
      await giveToWish(c, wishId, amount, null);
      await unlockHats(c);
    }
    expect(await closet(rich)).toContain("hat_06");
    expect((await closet(rich)).sort()).toEqual((await closet(poor)).sort());
    // 서버가 해금을 판단하므로 저장할 때도 옷장에 아직 없던 모자가 풀린다.
    await saveChoice(poor, { hatId: 6, bg: 1, pose: 1 });
    expect((await getAccount(poor))!.hatId).toBe(6);
  }, 90_000);

  it("FR-27 조건을 채우지 않은 계정은 잠긴 모자를 저장할 수 없고, 금액은 해금 판단에 쓰이지 않는다", async () => {
    await expect(saveChoice(owner, { hatId: 6, bg: 1, pose: 1 })).rejects.toThrow(/locked/);
    await expect(saveChoice(owner, { hatId: 9, bg: 1, pose: 1 })).rejects.toThrow(/locked/);
  }, 30_000);

  it("FR-27 방명록 5회로 07, 초대로 가입한 친구 1명으로 08이 풀린다", async () => {
    const writer = await accountClient("방명손");
    for (let i = 1; i <= 5; i++) {
      await unlockHats(writer);
      expect(await closet(writer)).not.toContain("hat_07");
      await writeGuestbook(writer, (await getAccount(owner))!.id, "star", `안녕 ${i}`);
    }
    await unlockHats(writer);
    expect(await closet(writer)).toContain("hat_07");

    const invitee = await accountClient("초대손님");
    await requestFriend(invitee, (await getAccount(owner))!.friendCode);
    await respondFriend(owner, (await getAccount(invitee))!.id, true);
    await unlockHats(owner);
    expect(await closet(owner)).toContain("hat_08");
  }, 90_000);

  it("FR-26 나무 장식 수는 그 방에 보탠 횟수와 같고 볼 수 없는 계정에는 0이다", async () => {
    const ownerId = (await getAccount(owner))!.id;
    expect(await getOrnaments(owner, ownerId)).toBe(6);
    expect(await getOrnaments(rich, ownerId)).toBe(6); // 방이 '링크'라 방문자도 본다
    await saveVisibility(owner, "friends");
    expect(await getOrnaments(rich, ownerId)).toBe(0);
  }, 30_000);
});
