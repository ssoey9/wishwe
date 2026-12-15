// Integration: .env.local의 Supabase 프로젝트를 상대로 돈다(DEC-003).
// supabase/migrations/0010_guestbook_reactions.sql이 적용돼 있어야 한다(node scripts/db.mjs push).
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { getAccount } from "./account";
import { hideGuestbook, readGuestbook, reportGuestbook, validateGuestbook, writeGuestbook } from "./guestbook";
import { postThanks, writeLetter } from "./letters";
import { getReactions, react } from "./reactions";
import { saveVisibility } from "./room";
import { blockUser } from "./friends";
import { addDays, kstDate, validateWish } from "./wish";
import { createWish } from "./wishes";
import { accountClient } from "./supabase/testing";

const wishValue = () => {
  const checked = validateWish({ title: "헤드폰", price: 100000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: addDays(kstDate(new Date()), 5) }, new Date());
  if (!checked.ok) throw new Error(checked.error);
  return checked.value;
};

describe("방명록·리액션·금지어·신고 (Integration)", () => {
  let owner: SupabaseClient;
  let ownerId: string;
  let author: SupabaseClient;
  let others: SupabaseClient[];
  let wishId: string;

  beforeAll(async () => {
    [owner, author, ...others] = await Promise.all(["방명주인", "방명손님", "신고일", "신고이", "신고삼"].map(accountClient));
    ownerId = (await getAccount(owner))!.id;
    await saveVisibility(owner, "link");
    wishId = await createWish(owner, wishValue(), "https://qr.kakaopay.com/FAKECODE123");
  }, 180_000);

  it("FR-22 방명록을 남기면 주인 방 보드에 바로 보이고, 주인은 숨길 수 있다", async () => {
    await writeGuestbook(author, ownerId, "star", "놀러 왔어요");
    const seen = await readGuestbook(owner, ownerId);
    expect(seen.map((e) => [e.sticker, e.body, e.author])).toEqual([["star", "놀러 왔어요", "방명손님"]]);
    expect((await readGuestbook(others[0], ownerId)).length).toBe(1); // 방을 볼 수 있는 다른 계정도 본다
    await hideGuestbook(owner, seen[0].id);
    expect(await readGuestbook(owner, ownerId)).toEqual([]);
  }, 30_000);

  it("FR-22 서버는 41자 한마디·없는 스티커·빈 글과 남의 숨기기를 거절한다", async () => {
    await expect(writeGuestbook(author, ownerId, "star", "가".repeat(41))).rejects.toThrow("invalid body");
    await expect(writeGuestbook(author, ownerId, "star", "   ")).rejects.toThrow("invalid body");
    await expect(writeGuestbook(author, ownerId, "zzz", "안녕")).rejects.toThrow("invalid sticker");
    await expect(writeGuestbook(owner, ownerId, "star", "내 방")).rejects.toThrow("room closed");
    await writeGuestbook(author, ownerId, "moon", "가".repeat(40));
    const [entry] = await readGuestbook(owner, ownerId);
    await expect(hideGuestbook(author, entry.id)).rejects.toThrow("not owner");
    expect(validateGuestbook({ sticker: "star", body: "가".repeat(41) }).ok).toBe(false);
    expect(validateGuestbook({ sticker: "star", body: " 안녕 " })).toEqual({ ok: true, value: { sticker: "star", body: "안녕" } });
  }, 30_000);

  it("FR-23 같은 사람이 리액션을 두 번 눌러도 수는 1만 오르고, 바꾸면 종류만 옮겨 간다", async () => {
    const mine = (rows: { kind: string; n: number; mine: boolean }[]) => Object.fromEntries(rows.map((r) => [r.kind, r.n]));
    await react(author, wishId, "cheer");
    await react(author, wishId, "cheer");
    expect(mine(await getReactions(author, wishId))).toEqual({ cheer: 1, want: 0, suits: 0 });
    await react(others[0], wishId, "cheer");
    expect(mine(await getReactions(owner, wishId))).toEqual({ cheer: 2, want: 0, suits: 0 });
    await react(author, wishId, "want");
    const rows = await getReactions(author, wishId);
    expect(mine(rows)).toEqual({ cheer: 1, want: 1, suits: 0 });
    expect(rows.find((r) => r.mine)?.kind).toBe("want");
    await expect(react(author, wishId, "zzz")).rejects.toThrow("invalid kind");
    await expect(react(owner, wishId, "cheer")).rejects.toThrow("wish not found");
  }, 30_000);

  it("FR-29 금지어가 든 방명록·편지·고마움 인증은 저장되지 않는다", async () => {
    const before = (await readGuestbook(owner, ownerId)).length;
    await expect(writeGuestbook(author, ownerId, "star", "이 시 발 뭐야")).rejects.toThrow("banned word");
    await expect(writeGuestbook(author, ownerId, "star", "병신")).rejects.toThrow("banned word");
    expect((await readGuestbook(owner, ownerId)).length).toBe(before);
    await expect(writeLetter(author, wishId, { body: "씨발", paper: "snow", props: [] }, null)).rejects.toThrow("banned word");
    await expect(postThanks(owner, wishId, "https://example.com/a.png", "지랄")).rejects.toThrow("banned word");
  }, 30_000);

  it("FR-29 서로 다른 계정 3명이 신고하면 방명록이 자동으로 숨겨지고, 한 계정이 여러 번 해도 1번이다", async () => {
    const [entry] = await readGuestbook(owner, ownerId);
    await reportGuestbook(others[0], entry.id);
    await reportGuestbook(others[0], entry.id);
    await reportGuestbook(others[1], entry.id);
    expect((await readGuestbook(owner, ownerId)).some((e) => e.id === entry.id)).toBe(true);
    await reportGuestbook(others[2], entry.id);
    expect((await readGuestbook(owner, ownerId)).some((e) => e.id === entry.id)).toBe(false);
    await expect(reportGuestbook(author, entry.id)).rejects.toThrow("cannot report");
  }, 30_000);

  it("FR-30 방명록은 하루 5개까지이고 6번째는 거절된다. 차단된 사람은 남길 수 없다", async () => {
    const day = await accountClient("도배손님");
    const count = async () => (await readGuestbook(owner, ownerId)).length;
    const before = await count();
    for (let i = 0; i < 5; i++) await writeGuestbook(day, ownerId, "heart", `안녕 ${i}`);
    await expect(writeGuestbook(day, ownerId, "heart", "여섯 번째")).rejects.toThrow("daily limit");
    expect(await count()).toBe(before + 5);
    await blockUser(owner, (await getAccount(day))!.id);
    await expect(writeGuestbook(day, ownerId, "heart", "차단됨")).rejects.toThrow("room closed");
  }, 60_000);
});
