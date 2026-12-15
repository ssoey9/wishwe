import { describe, expect, it } from "vitest";
import { progressOf, validateAmount } from "./give";
import { parsePayLink } from "./pay-link";

describe("보태기 경계 2 (unit_tester)", () => {
  it("FR-12 쿼리·탭 줄바꿈·사용자정보·빈 경로 변형은 거절한다", () => {
    for (const bad of [
      "https://qr.kakaopay.com/x?a=1",
      "https://user@qr.kakaopay.com/x",
      "https://user:pw@qr.kakaopay.com/x",
      "https://qr.kakaopay.com",
      "https://QR.KAKAOPAY.COM.evil.test/x",
      "https://qr.kakaopay.com/x y",
      "https://qr.kakaopay.com/" + "a".repeat(101),
    ]) expect(parsePayLink(bad), bad).toBeNull();
    expect(parsePayLink("\nhttps://qr.kakaopay.com/TESTCODE0000\n")).toBe("https://qr.kakaopay.com/TESTCODE0000");
  });

  it("FR-11 음수·큰 금액·소수 문자열", () => {
    for (const bad of [-1000, "1000.5", "0x3E8abc", 1000000.1]) expect(validateAmount(bad).ok, String(bad)).toBe(false);
    expect(validateAmount(1000000).ok).toBe(true);
  });

  it("FR-14 70% 정확 경계", () => {
    expect(progressOf(98000, 140000)).toBe(70);
    expect(progressOf(97000, 140000)).toBe(69);
  });
});
