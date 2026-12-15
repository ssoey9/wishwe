// unit_tester 추가: FR-04 경계 사례.
// 기대값은 SPEC FR-04의 구간(걷기 0–6 → 바라보기 6–9 → 반대로 걷기 9–15 → 폴짝 15–16 → 졸기 16–22)과
// DESIGN 6장·10.4(프레임 쓰는 법)에서 가져왔다. 구현의 표(PHASES)는 보지 않는다.
import { afterEach, describe, expect, it, vi } from "vitest";
import { KKAMGO_STATE_LABEL, kkamgoState, kkamgoView, type KkamgoFrame } from "./kkamgo";

const label = (t: number) => KKAMGO_STATE_LABEL[kkamgoState(t)];
const EPS = 0.001;

const SPEC_PHASES: [from: number, to: number, name: string][] = [
  [0, 6, "걷기"],
  [6, 9, "바라보기"],
  [9, 15, "반대로 걷기"],
  [15, 16, "폴짝"],
  [16, 22, "졸기"],
];

/** SPEC의 구간표로 계산한 기대 상태. ms는 정수라 부동소수 오차가 쌓이지 않는다. */
function specLabel(ms: number): string {
  const s = (ms % 22_000) / 1000;
  return SPEC_PHASES.find(([from, to]) => s >= from && s < to)![2];
}

/** from초부터 to초 직전까지 10ms 간격의 시각(초). */
function sweep(from: number, to: number): number[] {
  const times: number[] = [];
  for (let ms = from * 1000; ms < to * 1000; ms += 10) times.push(ms / 1000);
  return times;
}

/** 이어서 같은 값은 하나로 줄인다. */
const runs = <T,>(values: T[]) => values.filter((value, i) => i === 0 || value !== values[i - 1]);

afterEach(() => {
  vi.useRealTimers();
});

describe("FR-04 스스로 움직이는 깜고 경계 (unit_tester)", () => {
  it("FR-04 구간 경계 바로 안팎: 각 구간은 시작 시각에 시작해 끝 시각 직전까지다", () => {
    for (const [from, to, name] of SPEC_PHASES) {
      expect(label(from), `t=${from}`).toBe(name);
      expect(label(from + EPS), `t=${from}+`).toBe(name);
      expect(label(to - EPS), `t=${to}-`).toBe(name);
    }
    // 22초 직전은 졸기, 22초는 다음 주기의 걷기다.
    expect(label(22 - EPS)).toBe("졸기");
    expect(label(22)).toBe("걷기");
    expect(label(22 + EPS)).toBe("걷기");
  });

  it("FR-04 세 주기(66초)를 10ms 간격으로 훑어도 상태가 SPEC의 구간표와 같고, 그릴 모습의 상태도 같다", () => {
    for (let ms = 0; ms < 66_000; ms += 10) {
      const t = ms / 1000;
      expect(label(t), `t=${t}`).toBe(specLabel(ms));
      expect(KKAMGO_STATE_LABEL[kkamgoView(t, 1, false).state as keyof typeof KKAMGO_STATE_LABEL], `view t=${t}`).toBe(specLabel(ms));
    }
  });

  it("FR-04 오래 켜 둔 방에서도 주기가 어긋나지 않는다 (하루, 백만 주기 뒤)", () => {
    expect(label(22 * 3927 + 7)).toBe("바라보기"); // 약 24시간 뒤
    expect(label(22 * 3927 + 18)).toBe("졸기");
    expect(label(22 * 1_000_000 + 7)).toBe("바라보기");
    expect(label(22 * 1_000_000 + 18)).toBe("졸기");
    expect(label(22 * 1_000_000 + 5.5)).toBe("걷기");
    expect(label(22 * 1_000_000 + 15.5)).toBe("폴짝");
  });

  it("FR-04 순수 함수: 벽시계가 몇 시든 같은 t는 같은 결과다 (시계를 읽지 않는다)", () => {
    vi.useFakeTimers();
    const results = ["2026-12-09T00:00:00+09:00", "2026-12-24T23:59:59+09:00", "2027-04-01T12:00:00+09:00"].map((now) => {
      vi.setSystemTime(new Date(now));
      return [7, 18, 3.3, 12.4, 15.5].map((t) => [kkamgoState(t), kkamgoView(t, 1, false)]);
    });
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
    expect(results[0][0][0]).toBe("look");
    expect(results[0][1][0]).toBe("doze");
  });

  it("FR-04 걸어간 만큼 돌아온다: 위치는 0~1 안에서 이어지고(순간 이동 없음), 멈춰 바라보는 곳은 걸어간 끝이다", () => {
    const times = sweep(0, 44.01);
    const xs = times.map((t) => kkamgoView(t, 1, false).x);
    for (const [i, x] of xs.entries()) {
      expect(x, `t=${times[i]}`).toBeGreaterThanOrEqual(0);
      expect(x, `t=${times[i]}`).toBeLessThanOrEqual(1);
      // 6초에 0→1을 걷는다: 10ms에 1/600. 그보다 크게 뛰면 순간 이동이다.
      if (i > 0) expect(Math.abs(x - xs[i - 1]), `t=${times[i]}`).toBeLessThanOrEqual(1 / 600 + 1e-9);
    }
    expect(kkamgoView(0, 1, false).x).toBe(0);
    for (const t of sweep(6, 9)) expect(kkamgoView(t, 1, false).x, `t=${t}`).toBe(1);
    for (const t of sweep(15, 22)) expect(kkamgoView(t, 1, false).x, `t=${t}`).toBe(0);
    // 걷는 동안은 한 방향으로만 움직인다.
    const forward = sweep(0, 6).map((t) => kkamgoView(t, 1, false).x);
    const backward = sweep(9, 15).map((t) => kkamgoView(t, 1, false).x);
    expect(forward.every((x, i) => i === 0 || x > forward[i - 1])).toBe(true);
    expect(backward.every((x, i) => i === 0 || x < backward[i - 1])).toBe(true);
  });

  it("FR-04 '반대로 걷기'에서만 좌우로 뒤집힌다 (DESIGN 10.4)", () => {
    for (const t of sweep(0, 22)) {
      const view = kkamgoView(t, 1, false);
      expect(view.flip, `t=${t}`).toBe(view.state === "walkBack");
    }
  });

  it("FR-04 걷기는 윗줄 네 장(걷기 1·서기·걷기 2·서기)을 차례로 돌린다 (DESIGN 10.4)", () => {
    const cycle: KkamgoFrame[] = ["walk1", "stand", "walk2", "stand2"];
    for (const [from, to] of [
      [0, 6],
      [9, 15],
    ]) {
      const frames = runs(sweep(from, to).map((t) => kkamgoView(t, 1, false).frame));
      expect(new Set(frames)).toEqual(new Set(cycle));
      // 한 걸음씩 차례로 넘어간다(건너뛰지 않는다).
      for (const [i, frame] of frames.entries()) {
        if (i > 0) expect(cycle.indexOf(frame), `${from}~${to} ${i}번째`).toBe((cycle.indexOf(frames[i - 1]) + 1) % cycle.length);
      }
    }
  });

  it("FR-04 폴짝(15–16)은 웅크리기 → 공중 → 착지 순서로 한 번 뛴다 (DESIGN 10.4)", () => {
    expect(runs(sweep(15, 16).map((t) => kkamgoView(t, 1, false).frame))).toEqual(["crouch", "air", "land"]);
  });

  it("FR-04 졸기(16–22) 내내 앉아서 눈을 감고 zzz가 떠 있고, 그 밖의 구간에는 zzz가 없다", () => {
    for (const t of sweep(0, 22)) {
      const view = kkamgoView(t, 1, false);
      if (t >= 16) expect(view, `t=${t}`).toMatchObject({ state: "doze", frame: "sit", eyes: "closed", zzz: true });
      else expect(view.zzz, `t=${t}`).toBe(false);
    }
  });

  it("FR-04 눈 깜빡임은 멈춰 바라보는 동안(6–9)에만 있고, 걷거나 뛸 때는 눈을 뜨고 있다", () => {
    for (const t of [...sweep(0, 6), ...sweep(9, 16)]) expect(kkamgoView(t, 1, false).eyes, `t=${t}`).toBe("open");
    const looking = runs(sweep(6, 9).map((t) => kkamgoView(t, 1, false).eyes));
    // 눈을 뜬 채로 시작하고 끝나며, 감을 때는 반쯤 감은 눈을 거친다.
    expect(looking[0]).toBe("open");
    expect(looking.at(-1)).toBe("open");
    expect(looking).toContain("closed");
    for (const [i, eyes] of looking.entries()) {
      if (eyes === "closed") {
        expect(looking[i - 1]).toBe("half");
        expect(looking[i + 1]).toBe("half");
      }
    }
  });

  it("FR-04 prefers-reduced-motion이면 두 주기(44초) 내내 한 장의 정지 이미지다: 움직이지도, 깜빡이지도, zzz가 뜨지도 않는다", () => {
    for (const pose of [1, 2, 3]) {
      const first = kkamgoView(0, pose, true);
      expect(first).toMatchObject({ state: "still", flip: false, eyes: "open", zzz: false });
      for (const t of sweep(0, 44)) expect(kkamgoView(t, pose, true), `pose=${pose} t=${t}`).toEqual(first);
    }
    // 앉기 포즈를 고른 방은 reduced-motion에서도 앉아 있다.
    expect(kkamgoView(18, 3, true).frame).toBe("sit");
    expect(kkamgoView(18, 1, true).frame).toBe("stand");
  });

  it("FR-04 경과 시간이 어떤 유한한 값이어도 상태는 다섯 가지 중 하나다", () => {
    const states = new Set(Object.keys(KKAMGO_STATE_LABEL));
    for (const t of [0, 0.0001, 21.9999, 22, 1e6, 1e9 + 0.5, 86_400 * 365, Number.MAX_SAFE_INTEGER]) {
      expect(states.has(kkamgoState(t)), `t=${t}`).toBe(true);
      expect(states.has(kkamgoView(t, 1, false).state), `view t=${t}`).toBe(true);
    }
  });
});
