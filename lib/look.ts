// 방과 깜고의 모습: 저장 값의 뜻과 고를 수 있는 것 (FR-03, FR-05, FR-25).
// 여기의 규칙은 DB 함수 save_room·save_face가 다시 검사한다(supabase/migrations/0002_room.sql).

/** 배경·조명은 한 쌍으로 고른다(DEC-015). 색은 app/globals.css의 .room[data-bg]에 있다. */
export const ROOM_BGS = [
  { id: 1, name: "하늘빛" },
  { id: 2, name: "밤" },
  { id: 3, name: "분홍" },
  { id: 4, name: "초록" },
] as const;

/** 포즈 1(산책)은 FR-04의 22초 주기로 스스로 움직이고, 나머지는 한 자세로 가만히 있다. */
export const POSES = [
  { id: 1, name: "산책" },
  { id: 2, name: "서기" },
  { id: 3, name: "앉기" },
] as const;

export const FACES = [
  { id: "default", name: "기본" },
  { id: "pout", name: "뾰루퉁" },
  { id: "sleepy", name: "쿨쿨" },
  { id: "hehe", name: "헤헤" },
  { id: "heart", name: "하트뿅" },
] as const;
export type Face = (typeof FACES)[number]["id"];

/** 모자 9종: No.01~05는 누구나 쓰고, No.06~09는 옷장에 들어와야 쓴다(FR-27). */
export const HAT_COUNT = 9;
export const BASIC_HAT_COUNT = 5;

/** 잠긴 모자를 푸는 조건(FR-27). 금액은 조건에 없다. 판단은 DB 함수 unlock_hats가 한다. */
export const HAT_UNLOCKS: Record<number, string> = {
  6: "친구 위시에 보태기 3회",
  7: "방명록 5회",
  8: "친구 초대 가입 1명",
  9: "시즌 한정(봄에 보태기)",
};

export type Look = { face: Face; hatId: number; bg: number; pose: number };
/** 꾸미기 서랍에서 고르는 것. */
export type Choice = Pick<Look, "hatId" | "bg" | "pose">;

const DEFAULT_LOOK: Look = { face: "default", hatId: 1, bg: 1, pose: 1 };

const isId = (list: readonly { id: number }[], value: unknown): value is number =>
  list.some((item) => item.id === value);

export function isFace(value: unknown): value is Face {
  return FACES.some((face) => face.id === value);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 옷장(closet_items.item_type)에 적히는 모자 이름. */
export const hatItem = (hatId: number) => `hat_${pad(hatId)}`;

const isHatId = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= HAT_COUNT;

export function canWearHat(hatId: unknown, closet: readonly string[]): hatId is number {
  return isHatId(hatId) && (hatId <= BASIC_HAT_COUNT || closet.includes(hatItem(hatId)));
}

/** 서랍의 모자 칸 9개. */
export function hatChoices(closet: readonly string[]): { id: number; locked: boolean }[] {
  return Array.from({ length: HAT_COUNT }, (_, i) => ({ id: i + 1, locked: !canWearHat(i + 1, closet) }));
}

type Saved = { face: string; hatId: number; room: { bg: number; pose: number } };

/**
 * 저장된 값 → 화면에 그릴 모습. 홈과 친구가 보는 방이 같은 값을 이 함수로 읽으므로 같은 모습이 된다(FR-03).
 * 알 수 없는 값은 기본 모습으로 그린다.
 */
export function toLook(saved: Saved): Look {
  return {
    face: isFace(saved.face) ? saved.face : DEFAULT_LOOK.face,
    hatId: isHatId(saved.hatId) ? saved.hatId : DEFAULT_LOOK.hatId,
    bg: isId(ROOM_BGS, saved.room.bg) ? saved.room.bg : DEFAULT_LOOK.bg,
    pose: isId(POSES, saved.room.pose) ? saved.room.pose : DEFAULT_LOOK.pose,
  };
}

/** 서버 재검사: 서랍에서 온 값이 고를 수 있는 것인지 본다. 아니면 null. */
export function parseChoice(input: unknown, closet: readonly string[]): Choice | null {
  if (typeof input !== "object" || input === null) return null;
  const { hatId, bg, pose } = input as Record<string, unknown>;
  if (!canWearHat(hatId, closet) || !isId(ROOM_BGS, bg) || !isId(POSES, pose)) return null;
  return { hatId, bg, pose };
}

/** 서랍에서 하나를 고른 뒤의 미리보기(FR-05). 고를 수 없는 값이면 그대로 둔다. 저장된 모습은 건드리지 않는다. */
export function pick(look: Look, change: Partial<Choice>, closet: readonly string[]): Look {
  const next = parseChoice({ ...look, ...change }, closet);
  return next ? { ...look, ...next } : look;
}

/** 깜고 얼굴(모자 포함)에 쓰는 그림. 방의 깜고와 프로필 얼굴(FR-25)이 같은 그림을 쓴다. */
export function faceImages(look: Pick<Look, "face" | "hatId">): { face: string; hat: string } {
  const faceNo = FACES.findIndex((face) => face.id === look.face) + 1;
  return { face: `/assets/kkamgo/face_${pad(faceNo)}.png`, hat: `/assets/hat/${hatItem(look.hatId)}.png` };
}
