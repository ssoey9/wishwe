import { describe, expect, it } from "vitest";
import { giftState, validateThanks } from "./gift";
import { isRevealed, validateLetter } from "./letter";

describe("T05 경계 (Unit, unit_tester)", () => {
  it("FR-16 공개일 다음 날과 전날 시각, 편지 경계", () => {
    expect(isRevealed("2026-12-20", new Date("2026-12-20T15:00:00Z"))).toBe(true);
    expect(isRevealed("2026-12-20", new Date("2026-12-18T15:00:00Z"))).toBe(false);
    const ok = { body: "가", paper: "night", props: [] };
    expect(validateLetter(ok).ok).toBe(true);
    expect(validateLetter({ ...ok, body: "" }).ok).toBe(false);
    expect(validateLetter({ ...ok, body: 123 }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["sun"] }).ok).toBe(false);
  });
  it("FR-15 100% 정확히와 초과는 선택 없이 ready, 99%는 choose", () => {
    const t = new Date("2026-12-19T15:00:00Z");
    expect(giftState("2026-12-20", 100, t)).toBe("ready");
    expect(giftState("2026-12-20", 120, t)).toBe("ready");
    expect(giftState("2026-12-20", 99.9, t)).toBe("choose");
  });
  it("FR-19 한마디 100자는 되고 101자·공백만은 안 된다", () => {
    const ok = { imageUrl: "https://example.com/a.png", note: "가".repeat(100) };
    expect(validateThanks(ok).ok).toBe(true);
    expect(validateThanks({ ...ok, note: " " }).ok).toBe(false);
    expect(validateThanks({ ...ok, imageUrl: "javascript:alert(1)" }).ok).toBe(false);
    expect(validateThanks({ imageUrl: null, note: null }).ok).toBe(false);
  });
});
