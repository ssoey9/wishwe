import { describe, expect, it } from "vitest";
import { ROOM_CLOSED_MESSAGE, VISIBILITIES, isVisibility, roomAccess } from "./room-access";

describe("FR-06 방 공개 범위", () => {
  it("FR-06 '친구만'인 방을 친구가 아닌 계정이 열면 '친구만 볼 수 있어요'다", () => {
    expect(roomAccess("friends", "account")).toBe("closed");
    expect(ROOM_CLOSED_MESSAGE).toBe("친구만 볼 수 있어요");
  });

  it("FR-06 '친구만'인 방은 주인과 친구에게만 열린다", () => {
    expect(roomAccess("friends", "owner")).toBe("room");
    expect(roomAccess("friends", "friend")).toBe("room");
    expect(roomAccess("friends", "guest")).toBe("closed");
  });

  it("FR-06 위시 공유 링크로 들어온 사람은 '친구만'인 방이어도 그 위시 카드까지 본다", () => {
    expect(roomAccess("friends", "account", true)).toBe("wish");
    expect(roomAccess("friends", "guest", true)).toBe("wish");
    // 친구와 주인은 링크로 와도 방 전체를 본다.
    expect(roomAccess("friends", "friend", true)).toBe("room");
    expect(roomAccess("friends", "owner", true)).toBe("room");
  });

  it("FR-06 '링크가 있는 사람' 방은 친구가 아닌 계정에게도 열리고, 계정이 없는 사람에게는 열리지 않는다", () => {
    expect(roomAccess("link", "account")).toBe("room");
    expect(roomAccess("link", "friend")).toBe("room");
    expect(roomAccess("link", "owner")).toBe("room");
    expect(roomAccess("link", "guest")).toBe("closed");
    expect(roomAccess("link", "guest", true)).toBe("wish");
  });

  it("FR-06 공개 범위는 친구만·링크가 있는 사람 두 가지다", () => {
    expect(VISIBILITIES.map((item) => [item.id, item.name])).toEqual([
      ["friends", "친구만"],
      ["link", "링크가 있는 사람"],
    ]);
    expect(isVisibility("friends")).toBe(true);
    expect(isVisibility("public")).toBe(false);
    expect(isVisibility(undefined)).toBe(false);
  });
});
