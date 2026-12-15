import type { SupabaseClient } from "@supabase/supabase-js";
import { toLook, type Look } from "./look";
import type { WishValue } from "./wish";

/** 남이 보는 위시 카드. 개별 보태기 금액은 없다(금액 비공개). */
export type WishCard = { id: string; title: string; price: number; goal: number; imageUrl: string | null; revealAt: string; progress: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CardRow = { id: string; title: string; price: number; goal: number; image_url: string | null; reveal_at: string; progress: number };
const toCard = (r: CardRow): WishCard => ({ id: r.id, title: r.title, price: r.price, goal: r.goal, imageUrl: r.image_url, revealAt: r.reveal_at, progress: r.progress });

/** 위시 등록(FR-07). 값은 DB 함수가 다시 검사하고, 어기면 오류를 던진다. 새 위시의 id를 돌려준다. */
export async function createWish(supabase: SupabaseClient, wish: WishValue, payLink: string | null = null): Promise<string> {
  const { data, error } = await supabase.rpc("create_wish", {
    p_title: wish.title,
    p_price: wish.price,
    p_image_url: wish.imageUrl,
    p_product_url: wish.productUrl,
    p_reveal_at: wish.revealAt,
    p_pay_link: payLink,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** 공유 링크로 들어온 사람이 보는 위시와 그 주인의 방(FR-10). 로그인하지 않아도 되고, 없는 위시면 null. */
export async function getWish(supabase: SupabaseClient, wishId: string): Promise<{ wish: WishCard; nickname: string; look: Look } | null> {
  if (!UUID.test(wishId)) return null;
  const { data, error } = await supabase.rpc("get_wish", { p_id: wishId }).maybeSingle<
    CardRow & { nickname: string; face: string; hat_id: number; room: { bg: number; pose: number } }
  >();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { wish: toCard(data), nickname: data.nickname, look: toLook({ face: data.face, hatId: data.hat_id, room: data.room }) };
}

/** 볼 수 있는 방에 걸린 진행 중 위시. 없거나 방을 볼 수 없으면 null. */
export async function getRoomWish(supabase: SupabaseClient, ownerId: string): Promise<WishCard | null> {
  if (!UUID.test(ownerId)) return null;
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return null;
  const { data, error } = await supabase.rpc("get_room_wish", { p_owner: ownerId }).maybeSingle<CardRow>();
  if (error) throw new Error(error.message);
  return data ? toCard(data) : null;
}

/** 위시 주인 본인에게만 보이는 합계와 참여자 수(FR-13). 주인이 아니거나 로그인하지 않았으면 null. */
export async function getOwnerStats(supabase: SupabaseClient, wishId: string): Promise<{ total: number; participants: number } | null> {
  if (!UUID.test(wishId)) return null;
  const { data, error } = await supabase.rpc("owner_wish_stats", { p_wish: wishId }).maybeSingle<{ total: number; participants: number }>();
  if (error) throw new Error(error.message);
  return data ?? null;
}
