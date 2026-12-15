import { describe, expect, it } from "vitest";
import { progressOf, validateAmount } from "./give";

describe("보태기 금액과 진행률 (순수 함수)", () => {
  it("FR-11 999원·1,500원·0원·숫자가 아닌 값은 거절하고 1,000원 단위는 받는다", () => {
    for (const bad of [999, 1500, 0, -1000, 1000.5, "abc", "", undefined, null, NaN]) {
      expect(validateAmount(bad).ok, String(bad)).toBe(false);
    }
    expect(validateAmount(1000)).toEqual({ ok: true, value: 1000 });
    expect(validateAmount("30000")).toEqual({ ok: true, value: 30000 });
  });

  it("FR-14 합계 98,000원, 목표 140,000원이면 70%이고 소수점은 버리며 100%를 넘지 않는다", () => {
    expect(progressOf(98000, 140000)).toBe(70);
    expect(progressOf(1000, 140000)).toBe(0);
    expect(progressOf(139000, 140000)).toBe(99);
    expect(progressOf(140000, 140000)).toBe(100);
    expect(progressOf(200000, 140000)).toBe(100);
  });
});
