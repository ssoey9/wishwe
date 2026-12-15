import { describe, expect, it } from "vitest";
import { FETCH_SIZE, buildFeed, timeAgo, type FeedEvent } from "./feed";

const T0 = Date.parse("2026-12-10T03:00:00Z");
let n = 0;
const ev = (over: Partial<FeedEvent> & { minutesAgo?: number }): FeedEvent => ({
  id: `e${n++}`,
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

describe("FR-21 위시 피드 카드", () => {
  it("FR-21 같은 위시에 1시간 안에 4명이 보태면 카드 1장 '하늘 외 3명이 보탰어요'로 묶인다", () => {
    const events = [
      ev({ actorName: "하늘", minutesAgo: 0 }),
      ev({ actorName: "바다", minutesAgo: 10 }),
      ev({ actorName: "구름", minutesAgo: 30 }),
      ev({ actorName: "노을", minutesAgo: 59 }),
    ];
    const { cards } = buildFeed(events);
    expect(cards).toHaveLength(1);
    expect(cards[0].text).toBe("하늘 외 3명이 보탰어요");
  });

  it("FR-21 1시간이 지난 보태기, 다른 위시의 보태기는 따로 카드가 된다", () => {
    const events = [
      ev({ actorName: "하늘", minutesAgo: 0 }),
      ev({ actorName: "바다", minutesAgo: 5, wishId: "w2" }),
      ev({ actorName: "구름", minutesAgo: 60 }),
    ];
    expect(buildFeed(events).cards.map((c) => c.text)).toEqual(["하늘님이 보탰어요", "바다님이 보탰어요", "구름님이 보탰어요"]);
  });

  it("FR-21 카드 어디에도 금액이 없다", () => {
    const types = ["wish", "gave", "reach70", "reach100", "gift", "thanks", "hat"] as const;
    const { cards } = buildFeed(types.map((type) => ev({ type })));
    expect(cards).toHaveLength(types.length);
    for (const card of cards) expect(JSON.stringify(card)).not.toMatch(/\d원|amount|₩/);
    expect(cards.map((c) => c.text)).toEqual([
      "민지님이 새 위시를 올렸어요",
      "하늘님이 보탰어요",
      "민지님의 위시가 70%를 채웠어요",
      "민지님의 위시가 100%를 채웠어요",
      "민지님에게 선물이 도착했어요",
      "민지님이 고마움을 전했어요",
      "민지님이 새 모자를 얻었어요",
    ]);
  });

  it("FR-21 20개씩 끊고 다음 쪽 시작 시각을 돌려준다", () => {
    const events = Array.from({ length: 25 }, (_, i) => ev({ type: "wish", wishId: `w${i}`, minutesAgo: i }));
    const first = buildFeed(events);
    expect(first.cards).toHaveLength(20);
    expect(first.next).toBe(events[19].createdAt);
    const last = buildFeed(events.slice(20));
    expect(last.cards).toHaveLength(5);
    expect(last.next).toBeNull();
  });

  it("FR-21 한 번에 읽을 수 있는 만큼 꽉 차 왔으면 카드가 20장 미만이어도 다음 쪽이 있다", () => {
    const events = Array.from({ length: FETCH_SIZE }, (_, i) => ev({ minutesAgo: i / 100 }));
    const { cards, next } = buildFeed(events);
    expect(cards).toHaveLength(1);
    expect(next).toBe(events.at(-1)!.createdAt);
  });

  it("FR-21 소식이 없으면 빈 피드다", () => {
    expect(buildFeed([])).toEqual({ cards: [], next: null });
  });

  it("FR-21 시각은 주입한 시계로 방금·분·시간 전, 오래되면 서울 날짜로 보인다", () => {
    const now = new Date(T0);
    const at = (minutes: number) => new Date(T0 - minutes * 60_000).toISOString();
    expect(timeAgo(at(0), now)).toBe("방금");
    expect(timeAgo(at(5), now)).toBe("5분 전");
    expect(timeAgo(at(120), now)).toBe("2시간 전");
    // 2026-12-08T20:00Z = 서울 12월 9일 05시
    expect(timeAgo("2026-12-08T20:00:00Z", now)).toBe("12월 9일");
  });
});
