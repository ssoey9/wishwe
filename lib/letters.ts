import type { SupabaseClient } from "@supabase/supabase-js";
import type { LetterValue } from "./letter";

export type Letter = { id: string; paper: string; props: string[]; body: string; author: string };
export type Gift = {
  id: string; title: string; revealAt: string; status: string; progress: number; category: string;
  revealed: boolean; thanked: boolean; friends: { nickname: string; face: string }[];
};

/** 편지 쓰기. 값은 DB 함수가 다시 검사하고, 어기면 오류를 던진다. */
export async function writeLetter(supabase: SupabaseClient, wishId: string, letter: LetterValue, guest: { token: string; nickname: string } | null): Promise<void> {
  const { error } = await supabase.rpc("write_letter", {
    p_wish: wishId, p_body: letter.body, p_paper: letter.paper, p_props: letter.props,
    p_guest: guest?.token ?? null, p_nickname: guest?.nickname ?? null,
  });
  if (error) throw new Error(error.message);
}

/** 주인이 받은 편지 수. 공개일 전에도 볼 수 있다. */
export async function countLetters(supabase: SupabaseClient, wishId: string): Promise<number> {
  const { data, error } = await supabase.rpc("count_letters", { p_wish: wishId });
  if (error) throw new Error(error.message);
  return data as number;
}

/** 주인이 받은 편지 본문. 공개일 0시(KST) 전에는 서버가 거절해 오류를 던진다(sealed). */
export async function readLetters(supabase: SupabaseClient, wishId: string): Promise<Letter[]> {
  const { data, error } = await supabase.rpc("read_letters", { p_wish: wishId });
  if (error) throw new Error(error.message);
  return (data as { id: string; paper: string; props: string[]; body: string; author: string }[]).map((r) => ({ id: r.id, paper: r.paper, props: r.props, body: r.body, author: r.author }));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 선물 상자 상태(주인만). 내 위시가 아니거나 없으면 null. 금액은 없다. */
export async function getGift(supabase: SupabaseClient, wishId: string): Promise<Gift | null> {
  if (!UUID.test(wishId)) return null;
  const { data, error } = await supabase.rpc("get_gift", { p_wish: wishId }).maybeSingle<{
    id: string; title: string; reveal_at: string; status: string; progress: number; category: string;
    revealed: boolean; thanked: boolean; friends: { nickname: string; face: string }[];
  }>();
  if (error) throw new Error(error.message);
  return data ? { id: data.id, title: data.title, revealAt: data.reveal_at, status: data.status, progress: data.progress, category: data.category, revealed: data.revealed, thanked: data.thanked, friends: data.friends } : null;
}

/** 선물 열기. 공개일 전이면 거절하고, 100% 미만이면 선택(choice)이 있어야 한다. 아이템의 카테고리를 돌려준다. */
export async function openGift(supabase: SupabaseClient, wishId: string, choice: string | null): Promise<string> {
  const { data, error } = await supabase.rpc("open_gift", { p_wish: wishId, p_choice: choice });
  if (error) throw new Error(error.message);
  return data as string;
}

/** 고마움 인증. 보탠 계정마다 알림이 1번씩 기록되고, 그 수를 돌려준다. */
export async function postThanks(supabase: SupabaseClient, wishId: string, imageUrl: string, note: string): Promise<number> {
  const { data, error } = await supabase.rpc("post_thanks", { p_wish: wishId, p_image_url: imageUrl, p_note: note });
  if (error) throw new Error(error.message);
  return data as number;
}
