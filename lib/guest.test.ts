import { describe, expect, it } from "vitest";
import { enterAsGuest, parseGuest } from "./guest";

const TOKEN = "3f2b8c1e-0d4a-4b6f-9a7e-5c1d2e3f4a5b";

describe("FR-01 게스트 진입", () => {
  it("FR-01 게스트는 닉네임만으로 들어오고 새 토큰을 받는다", () => {
    expect(enterAsGuest("하늘", null, () => TOKEN)).toEqual({ token: TOKEN, nickname: "하늘" });
  });

  it("FR-01 게스트가 다시 들어오면 기기의 토큰은 그대로다", () => {
    const again = enterAsGuest("구름", { token: TOKEN, nickname: "하늘" }, () => "other");
    expect(again).toEqual({ token: TOKEN, nickname: "구름" });
  });

  it("FR-01 저장된 게스트 값을 읽고, 모양이 틀리면 버린다", () => {
    expect(parseGuest(JSON.stringify({ token: TOKEN, nickname: "하늘" }))).toEqual({
      token: TOKEN,
      nickname: "하늘",
    });
    expect(parseGuest(undefined)).toBeNull();
    expect(parseGuest("not json")).toBeNull();
    expect(parseGuest(JSON.stringify({ token: "abc", nickname: "하늘" }))).toBeNull();
    expect(parseGuest(JSON.stringify({ token: TOKEN, nickname: "하" }))).toBeNull();
  });
});
