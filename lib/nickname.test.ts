import { describe, expect, it } from "vitest";
import { parseNickname } from "./nickname";

describe("FR-01 닉네임", () => {
  it("FR-01 닉네임은 한글·영문·숫자 2~10자를 받는다", () => {
    expect(parseNickname("민지")).toBe("민지");
    expect(parseNickname("kkamgo01")).toBe("kkamgo01");
    expect(parseNickname("가나다라마바사아자차")).toBe("가나다라마바사아자차");
    expect(parseNickname("  하늘  ")).toBe("하늘");
  });

  it("FR-01 닉네임 1자·11자·기호·공백·빈 값은 거절한다", () => {
    expect(parseNickname("민")).toBeNull();
    expect(parseNickname("가나다라마바사아자차카")).toBeNull();
    expect(parseNickname("민지!")).toBeNull();
    expect(parseNickname("민 지")).toBeNull();
    expect(parseNickname("ㅁㅈ")).toBeNull();
    expect(parseNickname("")).toBeNull();
    expect(parseNickname(null)).toBeNull();
  });
});
