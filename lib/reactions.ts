// FR-23: 위시 리액션 3종. 1인 1위시 1개는 DB(reactions의 기본 키)와 함수 react가 지킨다. 이모지는 임시 그림이다(DEC-041).
import type { SupabaseClient } from "@supabase/supabase-js";

export const REACTIONS = [
  { id: "cheer", emoji: "👏", name: "응원해" },
  { id: "want", emoji: "🎁", name: "나도 갖고 싶어" },
  { id: "suits", emoji: "✨", name: "잘 어울려" },
] as const;

export type ReactionCount = { kind: string; n: number; mine: boolean };

export async function react(supabase: SupabaseClient, wishId: string, kind: string): Promise<void> {
  const { error } = await supabase.rpc("react", { p_wish: wishId, p_kind: kind });
  if (error) throw new Error(error.message);
}

/** 종류별 수와 내 선택. 누가 눌렀는지는 없다. */
export async function getReactions(supabase: SupabaseClient, wishId: string): Promise<ReactionCount[]> {
  const { data, error } = await supabase.rpc("get_reactions", { p_wish: wishId });
  if (error) throw new Error(error.message);
  return data as ReactionCount[];
}
