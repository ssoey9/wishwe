import { describe, expect, it } from "vitest";
import { buildFeed, timeAgo, type FeedEvent } from "./feed";
import { friendErrorMessage, parseFriendCode } from "./friend";

const T0 = Date.parse("2026-12-10T03:00:00Z");
let n = 0;
const ev = (over: Partial<FeedEvent> & { minutesAgo?: number }): FeedEvent => ({
  id: `x${n++}`,
  type: "gave",
  ownerId: "owner",
  ownerName: "민지",
  face: "default",
  hatId: 1,
  wishId: "w1",
  wishTitle: "헤드폰",
  actorName: "하늘",
  createdAt: new Date(T0 - (over.minutesAgo ?? 0) * 60_000).toISOString(),
  ...over,
});

describe("FR-21 피드 경계", () => {
  it("FR-21 59분 59초 차이는 묶이고 정확히 60분 차이는 갈라진다", () => {
    const a = ev({ minutesAgo: 0, actorName: "하늘" });
    const inside = ev({ actorName: "바다", createdAt: new Date(T0 - 3_599_000).toISOString() });
    const edge = ev({ actorName: "구름", createdAt: new Date(T0 - 3_600_000).toISOString() });
    expect(buildFeed([a, inside]).cards).toHaveLength(1);
    expect(buildFeed([a, edge]).cards).toHaveLength(2);
  });

  it("FR-21 같은 사람이 두 번 보태면 '외 N명'은 사람 수로 센다", () => {
    const { cards } = buildFeed([ev({ actorName: "하늘" }), ev({ actorName: "하늘", minutesAgo: 5 })]);
    expect(cards.map((c) => c.text)).toEqual(["하늘님이 보탰어요"]);
  });

  it("FR-21 묶음이 많아도 한 쪽은 카드 20장이고 next는 마지막 카드 묶음의 가장 오래된 소식이다", () => {
    const events = [
      ...Array.from({ length: 19 }, (_, i) => ev({ type: "wish", wishId: `k${i}`, minutesAgo: i })),
      ev({ wishId: "g", minutesAgo: 20 }),
      ev({ wishId: "g", minutesAgo: 30, actorName: "바다" }),
      ev({ type: "wish", wishId: "z", minutesAgo: 40 }),
    ];
    const { cards, next } = buildFeed(events);
    expect(cards).toHaveLength(20);
    expect(next).toBe(events[20].createdAt);
  });

  it("FR-21 금액을 나타내는 값은 카드에 없다(보탠 사람 이름만)", () => {
    const { cards } = buildFeed([ev({}), ev({ type: "reach70" })]);
    expect(Object.keys(cards[0]).sort()).toEqual(["at", "face", "hatId", "key", "ownerId", "sub", "text"]);
  });

  it("FR-21 시각 문구 경계: 59분 → 59분 전, 60분 → 1시간 전, 24시간 → 서울 날짜", () => {
    const now = new Date(T0);
    const at = (m: number) => new Date(T0 - m * 60_000).toISOString();
    expect(timeAgo(at(59), now)).toBe("59분 전");
    expect(timeAgo(at(60), now)).toBe("1시간 전");
    expect(timeAgo(at(24 * 60 - 1), now)).toBe("23시간 전");
    expect(timeAgo(at(24 * 60), now)).toBe("12월 9일");
  });

  it("FR-21 날짜는 UTC가 아니라 서울 기준이다(UTC 15:00 = 다음 날 0시)", () => {
    const now = new Date("2026-12-20T00:00:00Z");
    expect(timeAgo("2026-12-09T14:59:59Z", now)).toBe("12월 9일");
    expect(timeAgo("2026-12-09T15:00:00Z", now)).toBe("12월 10일");
  });
});

describe("FR-20 친구 코드 입력", () => {
  it("FR-20 형식이 아닌 코드는 거절하고 소문자·공백은 받아 준다", () => {
    expect(parseFriendCode(" abcd23 ")).toBe("ABCD23");
    for (const bad of ["ABCD2", "ABCD234", "ABCD0O", "ABCDI1", "ABC-23", "", null, 123456, undefined]) expect(parseFriendCode(bad)).toBeNull();
  });

  it("FR-20 DB 오류 문구는 알려진 사유로 바뀌고 모르는 오류도 일반 문구가 된다", () => {
    expect(friendErrorMessage("already friends")).toBe("이미 친구예요");
    expect(friendErrorMessage("blocked")).toBe("요청할 수 없는 사이예요");
    expect(friendErrorMessage("boom")).toBe("요청하지 못했어요");
  });
});
