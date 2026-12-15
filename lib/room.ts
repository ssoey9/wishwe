import type { SupabaseClient } from "@supabase/supabase-js";
import { toLook, type Choice, type Face, type Look } from "./look";
import type { Visibility } from "./room-access";

/** 남이 보는 방: 방을 그리는 데 필요한 값만 있다(친구 코드·옷장·공개 범위는 없다). */
export type RoomView = { nickname: string; look: Look };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 주인의 방을 읽는다. 볼 수 없는 방(공개 범위 밖, 없는 방, 로그인 전)이면 null.
 * 볼 수 있는지는 DB 함수 get_room이 정하고, 볼 수 없으면 서버가 행을 내려 주지 않는다(FR-06).
 */
export async function getRoom(supabase: SupabaseClient, ownerId: string): Promise<RoomView | null> {
  if (!UUID.test(ownerId)) return null;
  // 로그인하지 않은 사람(anon)은 get_room을 부를 권한이 없다. 묻기 전에 걸러 낸다.
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return null;
  const { data, error } = await supabase.rpc("get_room", { p_owner: ownerId }).maybeSingle<{
    nickname: string;
    face: string;
    hat_id: number;
    room: { bg: number; pose: number };
  }>();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { nickname: data.nickname, look: toLook({ face: data.face, hatId: data.hat_id, room: data.room }) };
}

/** 꾸미기 저장(모자, 배경·조명, 포즈). 값은 DB가 다시 검사하고, 고를 수 없는 값이면 오류를 던진다. */
export async function saveChoice(supabase: SupabaseClient, choice: Choice): Promise<void> {
  const { error } = await supabase.rpc("save_room", { p_hat_id: choice.hatId, p_bg: choice.bg, p_pose: choice.pose });
  if (error) throw new Error(error.message);
}

/** 참여로 받을 수 있는 모자를 옷장에 넣는다(FR-27). 무엇을 받을지는 DB 함수 unlock_hats가 정한다. */
export async function unlockHats(supabase: SupabaseClient): Promise<void> {
  const { error } = await supabase.rpc("unlock_hats");
  if (error) throw new Error(error.message);
}

export async function saveFace(supabase: SupabaseClient, face: Face): Promise<void> {
  const { error } = await supabase.rpc("save_face", { p_face: face });
  if (error) throw new Error(error.message);
}

export async function saveVisibility(supabase: SupabaseClient, visibility: Visibility): Promise<void> {
  const { error } = await supabase.rpc("save_visibility", { p_visibility: visibility });
  if (error) throw new Error(error.message);
}
