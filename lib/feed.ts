// FR-21: 위시 피드. 시간순으로 온 소식을 카드로 만든다(같은 위시의 '보탰어요'는 1시간 안에 묶는다).
// 시각은 시계를 주입받는 순수 함수라 Unit으로 확인한다. 금액은 어디에도 없다.

export type FeedType = "wish" | "gave" | "reach70" | "reach100" | "gift" | "thanks" | "hat";

/** DB 함수 get_feed의 한 줄. 최신순으로 온다. */
export type FeedEvent = {
  id: string;
  type: FeedType;
  ownerId: string;
  ownerName: string;
  face: string;
  hatId: number;
  wishId: string | null;
  wishTitle: string | null;
  actorName: string | null;
  createdAt: string;
};

export type FeedCard = {
  key: string;
  ownerId: string;
  face: string;
  hatId: number;
  text: string;
  sub: string | null;
  /** 이 카드에서 가장 최근 소식의 시각(ISO) */
  at: string;
};

/** 한 번에 읽는 소식 수(get_feed의 기본값)와 한 쪽의 카드 수 */
export const FETCH_SIZE = 100;
export const PAGE_SIZE = 20;
export const GROUP_WINDOW_MS = 60 * 60 * 1000;

type Group = { events: FeedEvent[] };

const names = (group: Group) => [...new Set(group.events.map((e) => e.actorName ?? "친구"))];

function describe(group: Group): Pick<FeedCard, "text" | "sub"> {
  const e = group.events[0];
  const owner = e.ownerName;
  switch (e.type) {
    case "wish":
      return { text: `${owner}님이 새 위시를 올렸어요`, sub: e.wishTitle };
    case "gave": {
      const who = names(group);
      return { text: who.length === 1 ? `${who[0]}님이 보탰어요` : `${who[0]} 외 ${who.length - 1}명이 보탰어요`, sub: `${owner}님의 위시 ${e.wishTitle ?? ""}`.trim() };
    }
    case "reach70":
      return { text: `${owner}님의 위시가 70%를 채웠어요`, sub: e.wishTitle };
    case "reach100":
      return { text: `${owner}님의 위시가 100%를 채웠어요`, sub: e.wishTitle };
    case "gift":
      return { text: `${owner}님에게 선물이 도착했어요`, sub: e.wishTitle };
    case "thanks":
      return { text: `${owner}님이 고마움을 전했어요`, sub: e.wishTitle };
    case "hat":
      return { text: `${owner}님이 새 모자를 얻었어요`, sub: null };
  }
}

/**
 * 최신순 소식을 카드로 만든다. 같은 위시의 '보탰어요'는 가장 최근 것에서 1시간 안에 있으면 한 장이다.
 * next는 다음 쪽을 읽을 때 get_feed에 넘길 시각(마지막 카드의 가장 오래된 소식). 더 없으면 null.
 * shortcut: 한 번에 FETCH_SIZE개만 읽어 묶으므로 쪽 경계에서 묶음이 둘로 나뉠 수 있다. 소식이 아주 많아지면 DB에서 묶는다.
 */
export function buildFeed(events: FeedEvent[], limit = PAGE_SIZE): { cards: FeedCard[]; next: string | null } {
  const groups: Group[] = [];
  const open = new Map<string, Group>();
  for (const e of events) {
    if (e.type === "gave" && e.wishId) {
      const g = open.get(e.wishId);
      if (g && Date.parse(g.events[0].createdAt) - Date.parse(e.createdAt) < GROUP_WINDOW_MS) {
        g.events.push(e);
        continue;
      }
      open.set(e.wishId, { events: [e] });
      groups.push(open.get(e.wishId)!);
    } else {
      groups.push({ events: [e] });
    }
  }
  const shown = groups.slice(0, limit);
  const cards = shown.map((g) => ({
    key: g.events[0].id,
    ownerId: g.events[0].ownerId,
    face: g.events[0].face,
    hatId: g.events[0].hatId,
    ...describe(g),
    at: g.events[0].createdAt,
  }));
  const more = groups.length > limit || events.length >= FETCH_SIZE;
  const last = shown.at(-1);
  return { cards, next: more && last ? last.events.at(-1)!.createdAt : null };
}

/** '방금', 'N분 전', 'N시간 전', 그보다 오래되면 서울 날짜(M월 D일). 시계를 넘겨 받는다. */
export function timeAgo(iso: string, now: Date): string {
  const diff = now.getTime() - Date.parse(iso);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  const kst = new Date(Date.parse(iso) + 9 * 60 * 60 * 1000);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}
