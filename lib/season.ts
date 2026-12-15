// 계절 나무 (FR-26). 시계를 주입받는 순수 함수이고 날짜는 Asia/Seoul 기준이다.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Season = "winter" | "spring" | "summer" | "fall";

/** 나무 그림 번호(tree_01~04)와 장식 파일 이름. 겨울·봄·여름·가을 순. */
export const SEASONS: readonly Season[] = ["winter", "spring", "summer", "fall"];
/** 방에 그리는 장식은 이 개수까지다(보태기 수가 더 커도 나무가 가려지지 않게, DEC-047). */
export const ORNAMENT_MAX = 12;

/** 각 시즌은 시작일부터 다음 시즌 시작 전날까지다(DEC-048): 봄 3.20–6.30, 여름 7.1–9.30, 가을 10.1–11.30, 겨울 12.1–3.19. */
export function seasonOf(now: Date): Season {
  const kst = new Date(now.getTime() + 9 * 3_600_000);
  const md = (kst.getUTCMonth() + 1) * 100 + kst.getUTCDate();
  if (md >= 1201) return "winter";
  if (md >= 1001) return "fall"; // 10.1–11.30
  if (md >= 701) return "summer";
  if (md >= 320) return "spring"; // 3.20–6.30
  return "winter";
}

export const treeImage = (season: Season) => `/assets/room/tree_0${SEASONS.indexOf(season) + 1}.png`;
export const ornamentImage = (season: Season) => `/assets/room/ornament_${season}.png`;

/** 그 방 나무의 장식 수(보태기 횟수). 금액은 없다. 볼 수 없는 방이면 0. */
export async function getOrnaments(supabase: SupabaseClient, owner: string): Promise<number> {
  const { data, error } = await supabase.rpc("tree_ornaments", { p_owner: owner });
  if (error) throw new Error(error.message);
  return typeof data === "number" ? data : 0;
}
