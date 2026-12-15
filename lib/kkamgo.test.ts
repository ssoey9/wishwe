import { describe, expect, it } from "vitest";
import { KKAMGO_CYCLE, KKAMGO_STATE_LABEL, kkamgoState, kkamgoView } from "./kkamgo";

const label = (t: number) => KKAMGO_STATE_LABEL[kkamgoState(t)];

describe("FR-04 스스로 움직이는 깜고", () => {
  it("FR-04 t=7초면 '바라보기', t=18초면 '졸기'가 계산된다", () => {
    expect(label(7)).toBe("바라보기");
    expect(label(18)).toBe("졸기");
  });

  it("FR-04 22초 주기: 걷기(0–6) → 바라보기(6–9) → 반대로 걷기(9–15) → 폴짝(15–16) → 졸기(16–22)", () => {
    expect(KKAMGO_CYCLE).toBe(22);
    expect([0, 5.9].map(label)).toEqual(["걷기", "걷기"]);
    expect([6, 8.9].map(label)).toEqual(["바라보기", "바라보기"]);
    expect([9, 14.9].map(label)).toEqual(["반대로 걷기", "반대로 걷기"]);
    expect([15, 15.9].map(label)).toEqual(["폴짝", "폴짝"]);
    expect([16, 21.9].map(label)).toEqual(["졸기", "졸기"]);
  });

  it("FR-04 22초가 지나면 처음부터 되풀이한다", () => {
    expect(label(22)).toBe("걷기");
    expect(label(22 + 7)).toBe("바라보기");
    expect(label(22 * 3 + 18)).toBe("졸기");
  });

  it("FR-04 걸어가서 멈췄다가 뒤집혀 돌아오고, 졸 때는 앉아서 눈을 감고 zzz가 뜬다", () => {
    const start = kkamgoView(0, 1, false);
    const middle = kkamgoView(3, 1, false);
    const looking = kkamgoView(7, 1, false);
    const back = kkamgoView(12, 1, false);
    const hop = kkamgoView(15.5, 1, false);
    const doze = kkamgoView(18, 1, false);

    expect(start).toMatchObject({ state: "walk", x: 0, flip: false, zzz: false });
    expect(middle.x).toBeCloseTo(0.5);
    expect(looking).toMatchObject({ state: "look", x: 1, frame: "stand", flip: false });
    expect(back).toMatchObject({ state: "walkBack", flip: true });
    expect(back.x).toBeCloseTo(0.5);
    expect(hop).toMatchObject({ state: "hop", x: 0, frame: "air" });
    expect(doze).toMatchObject({ state: "doze", x: 0, frame: "sit", eyes: "closed", zzz: true });
  });

  it("FR-04 바라보는 동안 눈을 깜빡인다", () => {
    const eyes = new Set<string>();
    for (let t = 6; t < 9; t += 0.05) eyes.add(kkamgoView(t, 1, false).eyes);
    expect(eyes).toEqual(new Set(["open", "half", "closed"]));
    expect(kkamgoView(6, 1, false).eyes).toBe("open");
  });

  it("FR-04 prefers-reduced-motion이면 시간이 흘러도 같은 정지 이미지다", () => {
    const still = kkamgoView(0, 1, true);
    expect(still).toEqual({ state: "still", frame: "stand", x: 0.5, flip: false, eyes: "open", zzz: false });
    for (const t of [3, 7, 12, 15.5, 18, 40]) expect(kkamgoView(t, 1, true)).toEqual(still);
  });

  it("FR-04 가만히 있는 포즈(서기·앉기)를 고르면 움직이지 않는다", () => {
    expect(kkamgoView(7, 2, false)).toEqual(kkamgoView(18, 2, false));
    expect(kkamgoView(7, 2, false)).toMatchObject({ state: "still", frame: "stand" });
    expect(kkamgoView(7, 3, false)).toMatchObject({ state: "still", frame: "sit", eyes: "open", zzz: false });
  });
});
