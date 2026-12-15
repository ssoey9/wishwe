import { describe, expect, it } from "vitest";
import { seasonOf, treeImage } from "./season";

// 한국 시간 정오로 날짜를 만든다.
const kst = (md: string) => new Date(`2026-${md}T12:00:00+09:00`);

describe("계절 나무 (순수 함수, 시계 주입)", () => {
  it("FR-26 12월 9일이면 겨울 트리, 4월 1일이면 벚꽃나무가 선택된다", () => {
    expect(seasonOf(kst("12-09"))).toBe("winter");
    expect(treeImage(seasonOf(kst("12-09")))).toBe("/assets/room/tree_01.png");
    expect(seasonOf(kst("04-01"))).toBe("spring");
    expect(treeImage(seasonOf(kst("04-01")))).toBe("/assets/room/tree_02.png");
  });

  it("FR-26 시즌 경계와 시즌 밖 기간(마지막 시즌 유지)", () => {
    const table: [string, string][] = [
      ["03-19", "winter"], ["03-20", "spring"], ["04-30", "spring"], ["05-01", "spring"], ["06-30", "spring"],
      ["07-01", "summer"], ["08-31", "summer"], ["09-30", "summer"], ["10-01", "fall"], ["11-15", "fall"],
      ["11-30", "fall"], ["12-01", "winter"], ["12-31", "winter"], ["01-01", "winter"],
    ];
    for (const [md, season] of table) expect(seasonOf(kst(md)), md).toBe(season);
  });

  it("FR-26 날짜는 Asia/Seoul 기준이다(UTC 11월 30일 15시는 서울 12월 1일 0시)", () => {
    expect(seasonOf(new Date("2026-11-30T15:00:00Z"))).toBe("winter");
    expect(seasonOf(new Date("2026-11-30T14:59:59Z"))).toBe("fall");
  });
});
