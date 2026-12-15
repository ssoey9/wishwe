// FR-15·17·18·19: 선물 상자의 상태, 미달 선택지, 아이템 이름, 고마움 인증 규칙. 순수 함수이고 시계는 받는다.
// 같은 규칙을 DB 함수 open_gift·post_thanks(supabase/migrations/0005_letters_gift.sql)가 다시 검사한다.
import { isHttpsUrl } from "./wish";
import { isRevealed } from "./letter";

/** 카테고리는 위시 이름으로 DB가 정한다(category_of). 아이템 id는 옷장에 `item_<카테고리>`로 들어간다. */
export const CATEGORIES = [
  { id: "headphone", name: "헤드폰" },
  { id: "camera", name: "카메라" },
  { id: "bag", name: "가방" },
  { id: "shoes", name: "신발" },
  { id: "perfume", name: "향수" },
  { id: "book", name: "책" },
  { id: "ticket", name: "티켓" },
  { id: "etc", name: "선물 상자" },
] as const;
export const itemName = (itemType: string) => CATEGORIES.find((c) => `item_${c.id}` === itemType)?.name;

export const SHORTFALL_CHOICES = [
  { id: "self", name: "모인 만큼 + 내 돈으로 구매" },
  { id: "cheaper", name: "더 저렴한 위시로 변경" },
  { id: "refund", name: "받은 돈 각자 돌려주기" },
] as const;

export const THANKS_MAX = 100;

/** sealed: 공개일 전 · choose: 100% 미만이라 선택이 먼저 · ready: 열 수 있다 */
export type GiftState = "sealed" | "choose" | "ready";
export function giftState(revealAt: string, progress: number, now: Date): GiftState {
  if (!isRevealed(revealAt, now)) return "sealed";
  return progress < 100 ? "choose" : "ready";
}

export function validateThanks(input: { imageUrl: unknown; note: unknown }): { ok: true; value: { imageUrl: string; note: string } } | { ok: false; error: string } {
  const imageUrl = typeof input.imageUrl === "string" ? input.imageUrl.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (!imageUrl || !isHttpsUrl(imageUrl)) return { ok: false, error: "사진은 https 주소로 1장 넣어 주세요" };
  if (!note || note.length > THANKS_MAX) return { ok: false, error: `한마디는 1~${THANKS_MAX}자로 적어 주세요` };
  return { ok: true, value: { imageUrl, note } };
}
