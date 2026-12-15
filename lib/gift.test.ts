import { describe, expect, it } from "vitest";
import { giftState, itemName, validateThanks } from "./gift";
import { isRevealed, validateLetter } from "./letter";

// 시계는 주입한다. 공개일 0시(KST) = 전날 15:00 UTC.
const beforeMidnight = new Date("2026-12-19T14:59:59Z");
const atMidnight = new Date("2026-12-19T15:00:00Z");

describe("편지·선물 도착 규칙 (Unit)", () => {
  it("FR-16 편지는 500자·편지지 4종·소품 3개까지다", () => {
    const ok = { body: "가".repeat(500), paper: "snow", props: ["star", "heart", "moon"] };
    expect(validateLetter(ok).ok).toBe(true);
    expect(validateLetter({ ...ok, body: "가".repeat(501) }).ok).toBe(false);
    expect(validateLetter({ ...ok, body: "  " }).ok).toBe(false);
    expect(validateLetter({ ...ok, paper: "gold" }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["star", "heart", "moon", "ribbon"] }).ok).toBe(false);
    expect(validateLetter({ ...ok, props: ["star", "star"] }).ok).toBe(false);
    for (const paper of ["snow", "check", "night", "lined"]) expect(validateLetter({ ...ok, paper }).ok).toBe(true);
  });

  it("FR-16 공개일 0시(KST) 직전까지는 봉인이고 0시부터 열린다", () => {
    expect(isRevealed("2026-12-20", beforeMidnight)).toBe(false);
    expect(isRevealed("2026-12-20", atMidnight)).toBe(true);
  });

  it("FR-17 시계를 공개일로 맞추면 상자를 열 수 있다", () => {
    expect(giftState("2026-12-20", 100, beforeMidnight)).toBe("sealed");
    expect(giftState("2026-12-20", 100, atMidnight)).toBe("ready");
  });

  it("FR-15 공개일에 100% 미만이면 선택이 먼저 나온다", () => {
    expect(giftState("2026-12-20", 99, atMidnight)).toBe("choose");
    expect(giftState("2026-12-20", 0, atMidnight)).toBe("choose");
    expect(giftState("2026-12-20", 99, beforeMidnight)).toBe("sealed");
  });

  it("FR-18 아이템 이름은 카테고리 8가지에 있다", () => {
    expect(itemName("item_headphone")).toBe("헤드폰");
    expect(itemName("item_etc")).toBe("선물 상자");
    expect(itemName("hat_06")).toBeUndefined();
  });

  it("FR-19 고마움 인증은 https 사진 1장과 100자 한마디다", () => {
    const ok = { imageUrl: "https://example.com/a.png", note: "고마워요" };
    expect(validateThanks(ok).ok).toBe(true);
    expect(validateThanks({ ...ok, note: "가".repeat(101) }).ok).toBe(false);
    expect(validateThanks({ ...ok, note: "" }).ok).toBe(false);
    expect(validateThanks({ ...ok, imageUrl: "http://example.com/a.png" }).ok).toBe(false);
    expect(validateThanks({ ...ok, imageUrl: "" }).ok).toBe(false);
  });
});
