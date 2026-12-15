// FR-22·29·30: 방명록(스티커 1개 + 40자, 하루 5개)과 신고. 같은 규칙을 DB 함수 write_guestbook·report_guestbook
// (supabase/migrations/0010_guestbook_reactions.sql)이 다시 검사한다. 금지어 목록은 DB의 banned_words 표 한 곳에 있다(DEC-041).
import type { SupabaseClient } from "@supabase/supabase-js";
import { PROPS } from "./letter";

export const GUESTBOOK_MAX = 40;
export const GUESTBOOK_BOARD = 12;
export const GUESTBOOK_DAILY_MAX = 5;

export type Entry = { id: string; sticker: string; body: string; author: string };

export function validateGuestbook(input: { sticker: unknown; body: unknown }): { ok: true; value: { sticker: string; body: string } } | { ok: false; error: string } {
  const sticker = PROPS.find((p) => p.id === input.sticker)?.id;
  if (!sticker) return { ok: false, error: "스티커를 골라 주세요" };
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!body || Array.from(body).length > GUESTBOOK_MAX) return { ok: false, error: `한마디는 1~${GUESTBOOK_MAX}자로 적어 주세요` };
  return { ok: true, value: { sticker, body } };
}

/** DB 함수가 던지는 오류 문구를 화면 문구로 바꾼다. 금지어는 저장 전 수정 안내다(FR-29). */
export function guestbookErrorMessage(message: string): string {
  if (message.includes("banned word")) return "상처가 될 수 있는 말이 들어 있어요. 다른 말로 고쳐 주세요";
  if (message.includes("daily limit")) return `방명록은 하루에 ${GUESTBOOK_DAILY_MAX}개까지 남길 수 있어요`;
  if (message.includes("room closed")) return "이 방에는 방명록을 남길 수 없어요";
  if (message.includes("no account")) return "로그인하면 방명록을 남길 수 있어요";
  return "방명록을 남기지 못했어요";
}

export async function writeGuestbook(supabase: SupabaseClient, owner: string, sticker: string, body: string): Promise<void> {
  const { error } = await supabase.rpc("write_guestbook", { p_owner: owner, p_sticker: sticker, p_body: body });
  if (error) throw new Error(error.message);
}

/** 숨겨지지 않은 최근 방명록(최신순, 최대 100개). 방을 볼 수 없으면 빈 목록. */
export async function readGuestbook(supabase: SupabaseClient, owner: string): Promise<Entry[]> {
  const { data, error } = await supabase.rpc("read_guestbook", { p_owner: owner });
  if (error) throw new Error(error.message);
  return data as Entry[];
}

export async function hideGuestbook(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.rpc("hide_guestbook", { p_id: id });
  if (error) throw new Error(error.message);
}

export async function reportGuestbook(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.rpc("report_guestbook", { p_id: id });
  if (error) throw new Error(error.message);
}
