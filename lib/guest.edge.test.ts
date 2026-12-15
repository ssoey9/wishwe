// unit_tester 추가: 게스트 토큰·쿠키 값(FR-01 behavior, DEC-009 (2))의 실패 경로.
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { enterAsGuest, parseGuest } from "./guest";

const TOKEN = "3f2b8c1e-0d4a-4b6f-9a7e-5c1d2e3f4a5b";

describe("FR-01 게스트 쿠키 값 (unit_tester)", () => {
  it("FR-01 실제로 발급한 토큰(UUID)으로 만든 게스트 값은 저장했다 읽어도 같다", () => {
    const guest = enterAsGuest("하늘", null, randomUUID);
    expect(guest.token).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(parseGuest(JSON.stringify(guest))).toEqual(guest);
  });

  it("FR-01 새 게스트는 서로 다른 토큰을 받는다", () => {
    const a = enterAsGuest("하늘", null, randomUUID);
    const b = enterAsGuest("하늘", null, randomUUID);
    expect(a.token).not.toBe(b.token);
  });

  it("FR-01 이미 토큰이 있으면 새 토큰을 만들지 않는다", () => {
    let calls = 0;
    enterAsGuest("구름", { token: TOKEN, nickname: "하늘" }, () => {
      calls += 1;
      return "x";
    });
    expect(calls).toBe(0);
  });

  it("FR-01 손댄 게스트 쿠키(토큰 없음·닉네임 규칙 위반·다른 모양)는 버린다", () => {
    for (const raw of [
      "",
      "null",
      "[]",
      "123",
      '"문자열"',
      JSON.stringify({ nickname: "하늘" }),
      JSON.stringify({ token: TOKEN }),
      JSON.stringify({ token: 1, nickname: "하늘" }),
      JSON.stringify({ token: TOKEN, nickname: 12 }),
      JSON.stringify({ token: `${TOKEN}0`, nickname: "하늘" }),
      JSON.stringify({ token: `${TOKEN}\n`, nickname: "하늘" }),
      JSON.stringify({ token: "' or 1=1 --", nickname: "하늘" }),
      JSON.stringify({ token: TOKEN, nickname: "가나다라마바사아자차카" }),
      JSON.stringify({ token: TOKEN, nickname: "하늘!" }),
      JSON.stringify({ token: TOKEN, nickname: "<b>a</b>" }),
      JSON.stringify([{ token: TOKEN, nickname: "하늘" }]),
    ]) {
      expect(parseGuest(raw), raw).toBeNull();
    }
  });

  it("FR-01 게스트 값에는 토큰과 닉네임만 남는다", () => {
    const parsed = parseGuest(JSON.stringify({ token: TOKEN, nickname: "하늘", userId: "admin", extra: 1 }));
    expect(parsed).toEqual({ token: TOKEN, nickname: "하늘" });
    expect(Object.keys(parsed!).sort()).toEqual(["nickname", "token"]);
  });
});
