import { describe, expect, it } from "vitest";
import { parsePayLink, payCodeTooLong } from "./pay-link";

describe("송금 링크 (FR-12)", () => {
  it("FR-12 허용 도메인의 https 주소는 통과한다", () => {
    expect(parsePayLink("https://qr.kakaopay.com/FAKECODE123")).toBe("https://qr.kakaopay.com/FAKECODE123");
    expect(parsePayLink("  https://QR.kakaopay.com/FAKECODE123 ")).toBe("https://qr.kakaopay.com/FAKECODE123");
  });

  it("FR-12 http와 다른 도메인은 거절한다", () => {
    for (const bad of [
      "http://qr.kakaopay.com/FAKECODE123",
      "https://toss.me/fake",
      "https://qr.kakaopay.com.evil.test/FAKECODE123",
      "https://evilqr.kakaopay.com/FAKECODE123",
      "https://qr.kakaopay.com@evil.test/FAKECODE123",
      "https://qr.kakaopay.com:8443/FAKECODE123",
      "https://qr.kakaopay.com/FAKECODE123?next=https://evil.test",
      "https://qr.kakaopay.com/",
      "javascript:alert(1)",
      "qr.kakaopay.com/FAKECODE123",
      "", 
    ]) {
      expect(parsePayLink(bad), bad).toBeNull();
    }
    expect(parsePayLink(undefined)).toBeNull();
  });

  it("FR-12 코드가 12자를 넘으면 경고 대상이고, 12자 이하는 아니다", () => {
    expect(payCodeTooLong("https://qr.kakaopay.com/FAKECODE1")).toBe(false);
    expect(payCodeTooLong("https://qr.kakaopay.com/FAKECODE1234")).toBe(false); // 12자
    expect(payCodeTooLong("https://qr.kakaopay.com/FAKECODE12345")).toBe(true); // 13자
    expect(payCodeTooLong("https://qr.kakaopay.com/FAKECODE12345678")).toBe(true);
    expect(payCodeTooLong("")).toBe(false);
  });
});
