// FR-06: 누가 방을 볼 수 있는가.
// 같은 규칙을 DB 함수 get_room(supabase/migrations/0002_room.sql)이 적용해 행을 내려 주거나 거절한다.
// 둘이 어긋나지 않는지는 lib/room.test.ts가 본다.

export const VISIBILITIES = [
  { id: "friends", name: "친구만" },
  { id: "link", name: "링크가 있는 사람" },
] as const;
export type Visibility = (typeof VISIBILITIES)[number]["id"];

export function isVisibility(value: unknown): value is Visibility {
  return VISIBILITIES.some((item) => item.id === value);
}

/** 방을 여는 사람: 주인, 친구, 친구가 아닌 계정, 계정이 없는 사람(게스트·로그인 전). */
export type Viewer = "owner" | "friend" | "account" | "guest";

/** room: 방을 본다 · wish: 방과 그 위시 카드까지 본다 · closed: '친구만 볼 수 있어요' */
export type RoomAccess = "room" | "wish" | "closed";

export const ROOM_CLOSED_MESSAGE = "친구만 볼 수 있어요";

/**
 * 방 공개 범위 판단. 위시 공유 링크로 들어온 사람은 방이 닫혀 있어도 그 위시 카드까지는 본다.
 * '링크가 있는 사람'은 지금은 방 주소를 가진 로그인한 계정까지다(DECISION.md).
 */
export function roomAccess(visibility: Visibility, viewer: Viewer, viaWishLink = false): RoomAccess {
  if (viewer === "owner" || viewer === "friend") return "room";
  if (visibility === "link" && viewer === "account") return "room";
  return viaWishLink ? "wish" : "closed";
}
