import { describe, expect, it } from "vitest";
import { ORNAMENT_MAX, ornamentImage, seasonOf, treeImage } from "./season";

describe("계절 나무 경계 (unit_tester)", () => {
  it("FR-26 KST 자정 직전과 직후로 시즌이 바뀐다", () => {
    expect(seasonOf(new Date("2026-03-19T14:59:59Z"))).toBe("winter"); // KST 3/19 23:59:59
    expect(seasonOf(new Date("2026-03-19T15:00:00Z"))).toBe("spring"); // KST 3/20 00:00
    expect(seasonOf(new Date("2026-06-30T15:00:00Z"))).toBe("summer"); // KST 7/1 00:00
    expect(seasonOf(new Date("2026-06-30T14:59:59Z"))).toBe("spring");
    expect(seasonOf(new Date("2026-09-30T15:00:00Z"))).toBe("fall"); // KST 10/1 00:00
    expect(seasonOf(new Date("2026-09-30T14:59:59Z"))).toBe("summer");
    expect(seasonOf(new Date("2026-12-31T15:00:00Z"))).toBe("winter"); // KST 1/1 유지
  });

  it("FR-26 시즌 밖 기간은 마지막 시즌을 유지한다(5월, 9월, 11월 말, 2월)", () => {
    const at = (md: string) => new Date(`2027-${md}T00:00:00+09:00`);
    expect(seasonOf(at("05-15"))).toBe("spring");
    expect(seasonOf(at("09-15"))).toBe("summer");
    expect(seasonOf(at("11-16"))).toBe("fall");
    expect(seasonOf(at("02-29".replace("29", "28")))).toBe("winter");
  });

  it("FR-26 네 시즌의 나무 파일은 tree_01~04, 장식은 계절 이름이고 장식 상한은 12", () => {
    expect((["winter", "spring", "summer", "fall"] as const).map(treeImage)).toEqual([
      "/assets/room/tree_01.png", "/assets/room/tree_02.png", "/assets/room/tree_03.png", "/assets/room/tree_04.png",
    ]);
    expect(ornamentImage("fall")).toBe("/assets/room/ornament_fall.png");
    expect(ORNAMENT_MAX).toBe(12);
  });
});
