// unit_tester 추가: FR-06 경계 사례.
// 기대값은 SPEC FR-06(친구만(기본) / 링크가 있는 사람, 위시 공유 링크는 그 위시 카드까지)과
// DEC-020(링크 = 방 주소, 로그인한 계정만)에서 가져왔다.
import { describe, expect, it } from "vitest";
import { ROOM_CLOSED_MESSAGE, isVisibility, roomAccess, type RoomAccess, type Viewer, type Visibility } from "./room-access";

describe("FR-06 방 공개 범위 경계 (unit_tester)", () => {
  it("FR-06 공개 범위 2 × 여는 사람 4 × 위시 링크 여부 2, 16가지 전부", () => {
    // [공개 범위, 여는 사람, 위시 공유 링크로 왔는가, 기대]
    const table: [Visibility, Viewer, boolean, RoomAccess][] = [
      // 주인과 친구는 언제나 방 전체를 본다.
      ["friends", "owner", false, "room"],
      ["friends", "owner", true, "room"],
      ["friends", "friend", false, "room"],
      ["friends", "friend", true, "room"],
      ["link", "owner", false, "room"],
      ["link", "owner", true, "room"],
      ["link", "friend", false, "room"],
      ["link", "friend", true, "room"],
      // '친구만': 친구가 아니면 닫혀 있고, 위시 공유 링크로 오면 그 위시 카드까지.
      ["friends", "account", false, "closed"],
      ["friends", "account", true, "wish"],
      ["friends", "guest", false, "closed"],
      ["friends", "guest", true, "wish"],
      // '링크가 있는 사람': 로그인한 계정은 방 전체. 계정이 없는 사람은 닫힘(DEC-020), 위시 링크로 오면 위시 카드까지.
      ["link", "account", false, "room"],
      ["link", "account", true, "room"],
      ["link", "guest", false, "closed"],
      ["link", "guest", true, "wish"],
    ];
    expect(table).toHaveLength(16);
    for (const [visibility, viewer, viaWishLink, expected] of table) {
      expect(roomAccess(visibility, viewer, viaWishLink), `${visibility} · ${viewer} · wish=${viaWishLink}`).toBe(expected);
    }
  });

  it("FR-06 위시 링크 여부를 주지 않으면 방 주소로 온 것으로 본다", () => {
    for (const visibility of ["friends", "link"] as const) {
      for (const viewer of ["owner", "friend", "account", "guest"] as const) {
        expect(roomAccess(visibility, viewer)).toBe(roomAccess(visibility, viewer, false));
      }
    }
  });

  it("FR-06 기본은 '친구만'이다: 알 수 없는 공개 범위나 알 수 없는 사람에게는 열리지 않는다", () => {
    for (const visibility of ["public", "LINK", "Link", " link", "", "all", null, undefined, 1, true]) {
      for (const viewer of ["account", "guest"] as const) {
        expect(roomAccess(visibility as Visibility, viewer), `${String(visibility)} · ${viewer}`).toBe("closed");
      }
    }
    for (const viewer of ["stranger", "OWNER", "Friend", "", null, undefined]) {
      for (const visibility of ["friends", "link"] as const) {
        expect(roomAccess(visibility, viewer as Viewer), `${visibility} · ${String(viewer)}`).toBe("closed");
      }
    }
  });

  it("FR-06 공개 범위 값은 friends·link 철자 그대로만 받는다", () => {
    for (const value of ["Friends", "FRIENDS", "link ", " link", "친구만", "링크가 있는 사람", "", "public", 0, null, undefined, {}, ["link"], true]) {
      expect(isVisibility(value), JSON.stringify(value)).toBe(false);
    }
  });

  it("FR-06 닫힌 방의 문구는 SPEC의 문장 그대로다", () => {
    expect(ROOM_CLOSED_MESSAGE).toBe("친구만 볼 수 있어요");
  });
});
