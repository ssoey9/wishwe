import type { SupabaseClient } from "@supabase/supabase-js";
import { FETCH_SIZE, type FeedEvent, type FeedType } from "./feed";

/** friend: 서로 수락 · incoming: 내가 받은 요청 · outgoing: 내가 보낸 요청(수락 전) */
export type FriendKind = "friend" | "incoming" | "outgoing";
export type FriendRow = { id: string; nickname: string; face: string; hatId: number; kind: FriendKind };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function call(supabase: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
}

export const requestFriend = (supabase: SupabaseClient, code: string) => call(supabase, "request_friend", { p_code: code });
export const requestFriendOfWish = (supabase: SupabaseClient, wishId: string) => call(supabase, "request_friend_of_wish", { p_wish: wishId });
export const respondFriend = (supabase: SupabaseClient, userId: string, accept: boolean) =>
  call(supabase, "respond_friend", { p_user: userId, p_accept: accept });
export const blockUser = (supabase: SupabaseClient, userId: string) => call(supabase, "block_user", { p_user: userId });

export async function listFriends(supabase: SupabaseClient): Promise<FriendRow[]> {
  const { data, error } = await supabase.rpc("list_friends");
  if (error) throw new Error(error.message);
  return (data as { id: string; nickname: string; face: string; hat_id: number; kind: FriendKind }[]).map((r) => ({
    id: r.id,
    nickname: r.nickname,
    face: r.face,
    hatId: r.hat_id,
    kind: r.kind,
  }));
}

/** 서로 수락한 친구의 소식을 최신순으로 읽는다. before보다 오래된 것부터. 금액은 내려오지 않는다. */
export async function getFeedEvents(supabase: SupabaseClient, before: string | null): Promise<FeedEvent[]> {
  const { data, error } = await supabase.rpc("get_feed", { p_before: before, p_limit: FETCH_SIZE });
  if (error) throw new Error(error.message);
  return (data as Record<string, unknown>[]).map((r) => ({
    id: r.id as string,
    type: r.type as FeedType,
    ownerId: r.owner_id as string,
    ownerName: r.owner_name as string,
    face: r.face as string,
    hatId: r.hat_id as number,
    wishId: r.wish_id as string | null,
    wishTitle: r.wish_title as string | null,
    actorName: r.actor_name as string | null,
    createdAt: r.created_at as string,
  }));
}

export const isUuid = (value: string) => UUID.test(value);
