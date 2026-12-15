import { describe, expect, it } from "vitest";
import { progressOf, validateAmount } from "./give";
import { parsePayLink } from "./pay-link";

describe("보태기 경계 (unit_tester)", () => {
  it("FR-11 1,000원 직전·직후와 문자열 입력", () => {
    expect(validateAmount(1999).ok).toBe(false);
    expect(validateAmount(2000).ok).toBe(true);
    expect(validateAmount("1500").ok).toBe(false);
    expect(validateAmount(" 1000 ").ok).toBe(true);
    expect(validateAmount(Infinity).ok).toBe(false);
    expect(validateAmount("1e3").ok).toBe(true); // Number("1e3")=1000: 서버 DB 쪽은 정수만 받으므로 무해
  });

  it("FR-14 버림 경계: 69.99%는 69, 목표 1,000원 위시", () => {
    expect(progressOf(97999, 140000)).toBe(69);
    expect(progressOf(1000, 1000)).toBe(100);
    expect(progressOf(0, 1000)).toBe(0);
  });

  it("FR-12 대문자 호스트·경로 대소문자·이중 슬래시·인코딩 우회", () => {
    expect(parsePayLink("https://qr.kakaopay.com/AbC_-9")).toBe("https://qr.kakaopay.com/AbC_-9");
    for (const bad of [
      "https://qr.kakaopay.com//x",
      "https://qr.kakaopay.com/a/b",
      "https://qr.kakaopay.com/a%2Fb",
      "https://qr.kakaopay.com./x",
      "https://qr.kakaopay.com\\@evil.test/x",
      "https://kakaopay.com/x",
      "https://qr.kakaopay.com/x#h",
      "https://qr.kakaopay.com/x?",
      "ftp://qr.kakaopay.com/x",
      123,
      null,
    ]) {
      expect(parsePayLink(bad as unknown), String(bad)).toBeNull();
    }
  });
});
