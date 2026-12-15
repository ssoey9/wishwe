// FR-07·08: 위시 등록 규칙과 70% 목표 계산. 순수 함수이고 시계는 받는다.
// 같은 규칙을 DB 함수 create_wish(supabase/migrations/0003_wishes.sql)가 다시 검사한다(서버 재검사).

export const PRICE_MIN = 10_000;
export const PRICE_MAX = 2_000_000;
export const REVEAL_MAX_DAYS = 60;
const TITLE_MAX = 60;
const URL_MAX = 2000;

/** 목표 = 상품가 x 0.7을 1,000원 단위로 올림. 부동소수점을 피하려고 정수로만 계산한다. */
export const goalOf = (price: number) => Math.floor((price * 7 + 9999) / 10000) * 1000;
/** 주인 부담 = 상품가 - 목표 */
export const ownerShareOf = (price: number) => price - goalOf(price);

/** 서울 날짜(YYYY-MM-DD). */
export const kstDate = (now: Date) => new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const isHttpsUrl = (value: string) => {
  if (value.length > URL_MAX) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export type WishInput = { title: unknown; price: unknown; imageUrl: unknown; productUrl: unknown; revealAt: unknown };
export type WishValue = { title: string; price: number; goal: number; imageUrl: string | null; productUrl: string | null; revealAt: string };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function validateWish(input: WishInput, now: Date): { ok: true; value: WishValue } | { ok: false; error: string } {
  const title = text(input.title);
  if (!title || title.length > TITLE_MAX) return { ok: false, error: `이름은 1~${TITLE_MAX}자로 적어 주세요` };
  const price = typeof input.price === "number" ? input.price : Number(text(input.price) || NaN);
  if (!Number.isInteger(price) || price < PRICE_MIN || price > PRICE_MAX) {
    return { ok: false, error: "가격은 10,000원부터 2,000,000원까지예요" };
  }
  const imageUrl = text(input.imageUrl) || null;
  const productUrl = text(input.productUrl) || null;
  if (!imageUrl && !productUrl) return { ok: false, error: "사진이나 상품 링크가 필요해요" };
  if ((imageUrl && !isHttpsUrl(imageUrl)) || (productUrl && !isHttpsUrl(productUrl))) {
    return { ok: false, error: "사진과 링크는 https 주소만 쓸 수 있어요" };
  }
  const revealAt = text(input.revealAt);
  const today = kstDate(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(revealAt) || revealAt < addDays(today, 1) || revealAt > addDays(today, REVEAL_MAX_DAYS)) {
    return { ok: false, error: "공개일은 내일부터 60일 안이에요" };
  }
  return { ok: true, value: { title, price, goal: goalOf(price), imageUrl, productUrl, revealAt } };
}
