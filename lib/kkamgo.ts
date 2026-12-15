// FR-04: 깜고는 22초 주기로 스스로 움직인다. 상태 = f(경과 시간). 시계는 부르는 쪽이 준다.
export const KKAMGO_CYCLE = 22;

export type KkamgoState = "walk" | "look" | "walkBack" | "hop" | "doze";

export const KKAMGO_STATE_LABEL: Record<KkamgoState, string> = {
  walk: "걷기",
  look: "바라보기",
  walkBack: "반대로 걷기",
  hop: "폴짝",
  doze: "졸기",
};

// 각 상태가 끝나는 시각(초).
const PHASES: [end: number, state: KkamgoState][] = [
  [6, "walk"],
  [9, "look"],
  [15, "walkBack"],
  [16, "hop"],
  [KKAMGO_CYCLE, "doze"],
];

function cycleTime(t: number): number {
  return ((t % KKAMGO_CYCLE) + KKAMGO_CYCLE) % KKAMGO_CYCLE;
}

/** 경과 시간(초) → 깜고의 상태. */
export function kkamgoState(t: number): KkamgoState {
  const s = cycleTime(t);
  return PHASES.find(([end]) => s < end)![1];
}

/** 몸 프레임. 스프라이트(public/assets/kkamgo/body_01.png)의 순서와 같다. */
export const KKAMGO_FRAMES = ["walk1", "stand", "walk2", "stand2", "crouch", "air", "land", "sit"] as const;
export type KkamgoFrame = (typeof KKAMGO_FRAMES)[number];

export type KkamgoView = {
  state: KkamgoState | "still";
  frame: KkamgoFrame;
  /** 걷는 길 위의 위치. 0에서 출발해 1까지 갔다가 돌아온다. */
  x: number;
  /** 반대쪽을 본다(그림을 좌우로 뒤집는다). */
  flip: boolean;
  eyes: "open" | "half" | "closed";
  zzz: boolean;
};

const WALK: KkamgoFrame[] = ["walk1", "stand", "walk2", "stand2"];
const walkFrame = (s: number) => WALK[Math.floor(s * 4) % WALK.length];

// 바라보는 3초 동안 두 번 깜빡인다(시작 시각, 초).
const BLINKS = [1, 2.2];
function blink(s: number): KkamgoView["eyes"] {
  for (const start of BLINKS) {
    const d = s - start;
    if (d >= 0 && d < 0.3) return d >= 0.1 && d < 0.2 ? "closed" : "half";
  }
  return "open";
}

const still = (frame: KkamgoFrame): KkamgoView => ({ state: "still", frame, x: 0.5, flip: false, eyes: "open", zzz: false });

/**
 * 경과 시간(초) → 화면에 그릴 깜고.
 * 포즈 1(산책)만 스스로 움직이고, 2(서기)·3(앉기)와 prefers-reduced-motion은 정지 이미지다.
 */
export function kkamgoView(t: number, pose: number, reducedMotion: boolean): KkamgoView {
  if (pose === 3) return still("sit");
  if (pose === 2 || reducedMotion) return still("stand");

  const s = cycleTime(t);
  const state = kkamgoState(t);
  const base = { state, flip: false, eyes: "open", zzz: false } as const;
  switch (state) {
    case "walk":
      return { ...base, frame: walkFrame(s), x: s / 6 };
    case "look":
      return { ...base, frame: "stand", x: 1, eyes: blink(s - 6) };
    case "walkBack":
      return { ...base, frame: walkFrame(s), x: 1 - (s - 9) / 6, flip: true };
    case "hop":
      return { ...base, frame: s < 15.3 ? "crouch" : s < 15.7 ? "air" : "land", x: 0 };
    case "doze":
      return { ...base, frame: "sit", x: 0, eyes: "closed", zzz: true };
  }
}
