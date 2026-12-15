// unit_tester 추가 사례(T07). Integration: .env.local의 Supabase 프로젝트를 쓴다. 기대값은 SPEC FR-22·23·29·30에서 가져왔다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { blockUser, requestFriend, respondFriend } from "./friends";
import { readGuestbook, reportGuestbook, validateGuestbook, writeGuestbook } from "./guestbook";
import { writeLetter } from "./letters";
import { getReactions, react } from "./reactions";
import { saveVisibility } from "./room";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";
import { accountClient, anonClient } from "./supabase/testing";

const wishValue = () => {
  const checked = validateWish({ title: "헤드폰", price: 100000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};

describe("T07 추가 사례 (Integration)", () => {
  let owner: SupabaseClient;
  let ownerId: string;
  let guest: SupabaseClient;
  let closed: SupabaseClient;
  let closedId: string;
  let wishId: string;

  beforeAll(async () => {
    [owner, guest, closed] = await Promise.all(["추가주인", "추가손님", "닫힌방"].map(accountClient));
    ownerId = (await getAccount(owner))!.id;
    closedId = (await getAccount(closed))!.id;
    await saveVisibility(owner, "link");
    wishId = await createWish(owner, wishValue(), "https://qr.kakaopay.com/FAKECODE123");
  }, 180_000);

  it("FR-22 한마디 40자는 글자 수로 센다(이모지 21개는 40자 이하)", () => {
    expect(validateGuestbook({ sticker: "star", body: "😀".repeat(21) }).ok).toBe(true);
  });

  it("FR-22 주인이 아닌 사람이 볼 수 없는 방(친구 공개)에는 쓰지도 읽지도 못한다", async () => {
    await expect(writeGuestbook(guest, closedId, "star", "안녕")).rejects.toThrow("room closed");
    expect(await readGuestbook(guest, closedId)).toEqual([]);
  }, 30_000);

  it("FR-22 로그인하지 않으면 방명록을 못 쓰고 못 읽고, 리액션도 못 누른다", async () => {
    const anon = anonClient();
    await expect(writeGuestbook(anon, ownerId, "star", "안녕")).rejects.toThrow();
    await expect(react(anon, wishId, "cheer")).rejects.toThrow();
    await expect(readGuestbook(anon, ownerId)).rejects.toThrow();
  }, 30_000);

  it("FR-23 없는 위시에는 리액션이 안 달리고, 카드는 항상 3종을 돌려준다", async () => {
    await expect(react(guest, "00000000-0000-0000-0000-000000000000", "cheer")).rejects.toThrow("wish not found");
    expect((await getReactions(guest, wishId)).map((r) => r.kind).sort()).toEqual(["cheer", "suits", "want"]);
  }, 30_000);

  it("FR-23 친구·위시 링크로 온 비친구는 누를 수 있고, 차단되면 막히지만 그전 리액션은 남는다", async () => {
    const [friend, stranger, blocked] = await Promise.all(["리액친구", "리액행인", "리액차단"].map(accountClient));
    const friendId = (await getAccount(friend))!.id;
    const w = wishId;
    const count = async (who: SupabaseClient) => (await getReactions(who, w)).reduce((a, r) => a + r.n, 0);
    await requestFriend(friend, (await getAccount(owner))!.friendCode);
    await respondFriend(owner, friendId, true);
    await react(friend, w, "cheer");
    expect(await count(owner)).toBe(1);
    await react(stranger, w, "want");
    await react(stranger, w, "want");
    expect(await count(owner)).toBe(2);
    await react(blocked, w, "suits");
    expect(await count(owner)).toBe(3);
    await blockUser(owner, (await getAccount(blocked))!.id);
    await expect(react(blocked, w, "cheer")).rejects.toThrow("wish not found");
    expect(await count(owner)).toBe(3);
    await expect(react(anonClient(), w, "cheer")).rejects.toThrow();
  }, 90_000);

  it("FR-23 unit_tester: 차단된 계정은 종류를 바꾸지도 못하고, 주인 본인·잘못된 종류도 거절된다", async () => {
    const blocked = await accountClient("리액차단2");
    const w = wishId;
    const count = async () => (await getReactions(owner, w)).reduce((a, r) => a + r.n, 0);
    await react(blocked, w, "cheer");
    const before = await count();
    await blockUser(owner, (await getAccount(blocked))!.id);
    await expect(react(blocked, w, "want")).rejects.toThrow("wish not found");
    expect(await count()).toBe(before);
    await expect(react(owner, w, "cheer")).rejects.toThrow("wish not found");
    await expect(react(guest, w, "bogus" as never)).rejects.toThrow();
  }, 90_000);

  it("FR-29 금지어 사이에 줄바꿈·탭을 끼워도 편지에는 저장되지 않는다", async () => {
    await expect(writeLetter(guest, wishId, { body: "시\n발", paper: "snow", props: [] }, null)).rejects.toThrow("banned word");
    await expect(writeLetter(guest, wishId, { body: "씨\t발", paper: "snow", props: [] }, null)).rejects.toThrow("banned word");
  }, 30_000);

  it("FR-29 주인도 신고할 수 있고 신고는 1번으로 센다", async () => {
    await writeGuestbook(guest, ownerId, "star", "신고 대상");
    const entry = (await readGuestbook(owner, ownerId)).find((e) => e.body === "신고 대상")!;
    await reportGuestbook(owner, entry.id);
    await reportGuestbook(owner, entry.id);
    expect((await readGuestbook(owner, ownerId)).some((e) => e.id === entry.id)).toBe(true);
  }, 30_000);
});
