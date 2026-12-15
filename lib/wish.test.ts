import { describe, expect, it } from "vitest";
import { addDays, goalOf, kstDate, ownerShareOf, validateWish } from "./wish";

// 2026-01-10 15:30 UTC = 서울 2026-01-11 00:30 (UTC로는 아직 10일, 서울로는 11일)
const now = new Date("2026-01-10T15:30:00Z");
const good = { title: "헤드폰", price: 200000, imageUrl: "https://example.com/a.png", productUrl: "", revealAt: "2026-01-20" };

describe("70% 목표 계산 (FR-08)", () => {
  it("FR-08 200,000원 상품의 목표는 140,000원, 주인 부담은 60,000원이다", () => {
    expect(goalOf(200000)).toBe(140000);
    expect(ownerShareOf(200000)).toBe(60000);
  });
  it("FR-08 99,000원의 목표는 70,000원이다(69,300 올림)", () => {
    expect(goalOf(99000)).toBe(70000);
    expect(ownerShareOf(99000)).toBe(29000);
  });
  it("FR-08 1,000원 단위로 딱 떨어지면 올리지 않고, 1원이라도 넘으면 올린다", () => {
    expect(goalOf(10000)).toBe(7000);
    expect(goalOf(100000)).toBe(70000);
    expect(goalOf(10001)).toBe(8000);
    expect(goalOf(2000000)).toBe(1400000);
  });
});

describe("위시 등록 규칙 (FR-07)", () => {
  it("FR-07 이름·가격·사진(또는 링크)이 있으면 목표까지 계산해 통과한다", () => {
    expect(validateWish(good, now)).toEqual({
      ok: true,
      value: { title: "헤드폰", price: 200000, goal: 140000, imageUrl: "https://example.com/a.png", productUrl: null, revealAt: "2026-01-20" },
    });
    expect(validateWish({ ...good, imageUrl: "", productUrl: "https://shop.example.com/p/1" }, now).ok).toBe(true);
  });

  it("FR-07 가격이 없거나 범위 밖이면 거절한다", () => {
    for (const price of [undefined, "", "abc", 9999, 2000001, 0, -1, 12345.5, "1e5x"]) {
      expect(validateWish({ ...good, price }, now).ok, String(price)).toBe(false);
    }
    expect(validateWish({ ...good, price: "10000" }, now).ok).toBe(true);
    expect(validateWish({ ...good, price: 2000000 }, now).ok).toBe(true);
  });

  it("FR-07 이름이 없거나 사진·링크가 둘 다 없으면 거절한다", () => {
    expect(validateWish({ ...good, title: "  " }, now).ok).toBe(false);
    expect(validateWish({ ...good, title: "가".repeat(61) }, now).ok).toBe(false);
    expect(validateWish({ ...good, imageUrl: "", productUrl: "" }, now).ok).toBe(false);
    expect(validateWish({ ...good, imageUrl: null, productUrl: undefined }, now).ok).toBe(false);
  });

  it("FR-07 사진과 링크는 https만 받는다", () => {
    for (const url of ["http://example.com/a.png", "javascript:alert(1)", "example.com/a.png", "ftp://example.com/a"]) {
      expect(validateWish({ ...good, imageUrl: url }, now).ok, url).toBe(false);
      expect(validateWish({ ...good, imageUrl: "", productUrl: url }, now).ok, url).toBe(false);
    }
  });

  it("FR-07 공개일은 서울 날짜로 내일부터 60일까지다", () => {
    expect(kstDate(now)).toBe("2026-01-11");
    expect(validateWish({ ...good, revealAt: "2026-01-11" }, now).ok).toBe(false); // 오늘
    expect(validateWish({ ...good, revealAt: "2026-01-12" }, now).ok).toBe(true); // 내일
    expect(validateWish({ ...good, revealAt: addDays("2026-01-11", 60) }, now).ok).toBe(true);
    expect(validateWish({ ...good, revealAt: addDays("2026-01-11", 61) }, now).ok).toBe(false);
    for (const revealAt of ["", "2026-13-40", "내일", undefined]) {
      expect(validateWish({ ...good, revealAt }, now).ok, String(revealAt)).toBe(false);
    }
  });
});
