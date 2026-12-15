import type { SupabaseClient } from "@supabase/supabase-js";

export type Account = {
  id: string;
  nickname: string;
  friendCode: string;
  face: string;
  hatId: number;
  room: { bg: number; light: number; pose: number };
  visibility: string;
  closet: string[];
};

/** 로그인한 사람의 계정(깜고·방·옷장). 아직 가입 전이거나 로그인하지 않았으면 null. */
export async function getAccount(supabase: SupabaseClient): Promise<Account | null> {
  // 로그인하지 않은 사람(anon)은 users를 읽을 권한이 없어 DB가 오류를 낸다. 묻기 전에 걸러 낸다.
  // 누구의 계정인지는 서명을 확인한 토큰에서 읽는다(쿠키에 적힌 user 값은 믿지 않는다).
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return null;
  const { data, error } = await supabase
    .from("users")
    .select("id, nickname, friend_code, face, hat_id, room, visibility, closet_items(item_type)")
    .eq("id", auth.claims.sub)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: data.id,
    nickname: data.nickname,
    friendCode: data.friend_code,
    face: data.face,
    hatId: data.hat_id,
    room: data.room,
    visibility: data.visibility,
    closet: (data.closet_items as { item_type: string }[]).map((item) => item.item_type),
  };
}

/** 가입: 닉네임으로 계정·친구 코드·기본 모자를 만든다. 닉네임 규칙은 DB가 다시 검사한다. */
export async function createAccount(supabase: SupabaseClient, nickname: string): Promise<void> {
  const { error } = await supabase.rpc("create_account", { p_nickname: nickname });
  if (error) throw new Error(error.message);
}
