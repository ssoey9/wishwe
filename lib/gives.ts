import type { SupabaseClient } from "@supabase/supabase-js";

/** 보태기 화면에 내려가는 값. 남의 금액도, 합계도 없다(진행률 %와 내 기록의 합만). */
export type GiveInfo = { id: string; title: string; goal: number; progress: number; payLink: string | null; isOwner: boolean; mine: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 진행 중인 위시의 보태기 정보. 없으면 null. guest는 게스트 토큰(내 기록을 읽을 때만 쓴다). */
export async function getGive(supabase: SupabaseClient, wishId: string, guest: string | null): Promise<GiveInfo | null> {
  if (!UUID.test(wishId)) return null;
  const { data, error } = await supabase
    .rpc("get_give", { p_wish: wishId, p_guest: guest })
    .maybeSingle<{ id: string; title: string; goal: number; progress: number; pay_link: string | null; is_owner: boolean; mine: number }>();
  if (error) throw new Error(error.message);
  return data ? { id: data.id, title: data.title, goal: data.goal, progress: data.progress, payLink: data.pay_link, isOwner: data.is_owner, mine: data.mine } : null;
}

/** '보냈어요' 기록. 금액·남은 목표·하루 3번은 DB 함수가 다시 검사하고, 어기면 오류를 던진다. */
export async function giveToWish(
  supabase: SupabaseClient,
  wishId: string,
  amount: number,
  guest: { token: string; nickname: string } | null,
): Promise<void> {
  const { error } = await supabase.rpc("give", { p_wish: wishId, p_amount: amount, p_guest: guest?.token ?? null, p_nickname: guest?.nickname ?? null });
  if (error) throw new Error(error.message);
}

/** 가입한 뒤 게스트로 보탠 기록을 내 계정으로 옮긴다. 옮긴 개수를 돌려준다. */
export async function claimGuestGives(supabase: SupabaseClient, token: string): Promise<number> {
  const { data, error } = await supabase.rpc("claim_guest_gives", { p_guest: token });
  if (error) throw new Error(error.message);
  return data as number;
}
