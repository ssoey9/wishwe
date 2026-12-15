// unit_tester 추가: FR-01 닉네임 규칙(2~10자, 한글·영문·숫자)의 경계와 실패 경로.
import { describe, expect, it } from "vitest";
import { parseNickname } from "./nickname";

describe("FR-01 닉네임 경계 (unit_tester)", () => {
  it("FR-01 닉네임 길이 경계: 2자와 10자는 받고 1자와 11자는 거절한다 (영문·숫자·섞인 글자)", () => {
    expect(parseNickname("ab")).toBe("ab");
    expect(parseNickname("12")).toBe("12");
    expect(parseNickname("abcdefghij")).toBe("abcdefghij");
    expect(parseNickname("1234567890")).toBe("1234567890");
    expect(parseNickname("민지a1")).toBe("민지a1");
    expect(parseNickname("가a1나b2다c3라")).toBe("가a1나b2다c3라");
    expect(parseNickname("a")).toBeNull();
    expect(parseNickname("1")).toBeNull();
    expect(parseNickname("abcdefghijk")).toBeNull();
    expect(parseNickname("가a1나b2다c3라마")).toBeNull();
  });

  it("FR-01 닉네임에 한글·영문·숫자가 아닌 글자가 있으면 거절한다", () => {
    for (const raw of [
      "민지_",
      "민-지",
      "min.ji",
      "민지\t깜고",
      "민지\n깜고",
      "민지😀",
      "😀😀",
      "漢字",
      "あいう",
      "１２３", // 전각 숫자
      "ａｂｃ", // 전각 영문
      "<b>ab</b>",
      "a'--",
    ]) {
      expect(parseNickname(raw), JSON.stringify(raw)).toBeNull();
    }
  });

  it("FR-01 공백만 있거나 공백을 떼면 2자가 안 되는 닉네임은 거절한다", () => {
    expect(parseNickname("   ")).toBeNull();
    expect(parseNickname(" 민 ")).toBeNull();
    expect(parseNickname("\n\n")).toBeNull();
  });

  it("FR-01 문자열이 아닌 닉네임은 거절한다", () => {
    expect(parseNickname(undefined)).toBeNull();
    expect(parseNickname(12)).toBeNull();
    expect(parseNickname(["민지"])).toBeNull();
    expect(parseNickname({ toString: () => "민지" })).toBeNull();
  });
});
