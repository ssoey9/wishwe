import { describe, expect, it } from "vitest";
import { isRevealed, validateLetter } from "./letter";

describe("T05 편지 순수 규칙 경계 (unit_tester)", () => {
  const ok = { body: "가", paper: "snow", props: [] as string[] };
  it("FR-16 본문 500자는 되고 501자·공백만은 안 된다", () => {
    expect(validateLetter({ ...ok, body: "가".repeat(500) }).ok).toBe(true);
    expect(validateLetter({ ...ok, body: "가".repeat(501) }).ok).toBe(false);
    expect(validateLetter({ ...ok, body: "   " }).ok).toBe(false);
  });
  it("FR-16 편지지 4종 밖·소품 4개·중복·목록 밖 소품은 거절한다", () => {
    expect(validateLetter({ ...ok, paper: "gold" }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["star", "heart", "moon"] }).ok).toBe(true);
    expect(validateLetter({ ...ok, props: ["star", "heart", "moon", "flower"] }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["star", "star"] }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["x"] }).ok).toBe(false);
  });
  it("FR-16 공개일 0시 KST 1초 전은 봉인, 정각은 공개", () => {
    expect(isRevealed("2026-12-20", new Date("2026-12-19T14:59:59Z"))).toBe(false);
    expect(isRevealed("2026-12-20", new Date("2026-12-19T15:00:00Z"))).toBe(true);
  });
});
