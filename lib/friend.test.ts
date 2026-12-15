import { describe, expect, it } from "vitest";
import { friendErrorMessage, parseFriendCode } from "./friend";

describe("FR-20 친구 코드", () => {
  it("FR-20 6자 코드는 대문자로 받고, 형식이 틀리면 받지 않는다", () => {
    expect(parseFriendCode(" ab3d7k ")).toBe("AB3D7K");
    for (const bad of ["", "ABC12", "ABC1234", "AB3D7I", "AB3D70", "AB-D7K", null, undefined, 123456]) {
      expect(parseFriendCode(bad), String(bad)).toBeNull();
    }
  });

  it("FR-20 서버 오류는 안내 문구가 된다", () => {
    expect(friendErrorMessage("unknown code")).toBe("그 코드의 친구를 찾지 못했어요");
    expect(friendErrorMessage("already friends")).toBe("이미 친구예요");
    expect(friendErrorMessage("blocked")).toBe("요청할 수 없는 사이예요");
    expect(friendErrorMessage("나머지")).toBe("요청하지 못했어요");
  });
});
