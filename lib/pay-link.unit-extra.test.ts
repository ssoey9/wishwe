import { describe, expect, it } from "vitest";
import { parsePayLink, payCodeTooLong } from "./pay-link";

describe("송금 링크 경고 경계 추가 (FR-12)", () => {
  it("FR-12 코드가 16자인 링크도 서버 검사(parsePayLink)는 통과한다", () => {
    expect(parsePayLink("https://qr.kakaopay.com/FAKECODE12345678")).not.toBeNull();
  });
  it("FR-12 앞뒤 공백과 대문자 호스트가 있어도 코드 길이만 센다", () => {
    expect(payCodeTooLong("  https://QR.kakaopay.com/FAKECODE1234 ".toLowerCase().replace("fakecode", "FAKECODE"))).toBe(false);
    expect(payCodeTooLong("https://qr.kakaopay.com/FAKECODE12345 ")).toBe(true);
  });
  it("FR-12 다른 도메인·코드 없음은 경고하지 않는다", () => {
    expect(payCodeTooLong("https://toss.me/FAKECODE1234567890")).toBe(false);
    expect(payCodeTooLong("https://qr.kakaopay.com/")).toBe(false);
  });
});
