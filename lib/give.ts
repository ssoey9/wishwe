// FR-11·14: 보태기 금액 검사와 진행률. 순수 함수이고, 같은 규칙을 DB 함수 give(0004_gives.sql)가 다시 검사한다.
// 남은 목표 이하인지와 하루 3번(서울 날짜 기준)은 합계와 기록이 필요해서 DB 함수만 검사한다.

export const GIVE_UNIT = 1000;
export const GIVE_DAILY_MAX = 3;

/** 진행률 = 합계 ÷ 목표, 소수점 버림, 최대 100. */
export const progressOf = (total: number, goal: number) => Math.min(100, Math.floor((total * 100) / goal));

/** 막대 전체 = 상품가. 앞 70%는 친구 몫(모인 만큼 ink, 남은 만큼 빗금), 뒤 30%는 주인 몫이다(폭은 %, 소수 첫째 자리). */
export function gaugeOf(progress: number) {
  const p = Math.min(100, Math.max(0, progress));
  const w = (n: number) => Math.round(n * 7) / 10;
  return { ink: w(p), hatch: w(100 - p), owner: 30 };
}

export function validateAmount(input: unknown): { ok: true; value: number } | { ok: false; error: string } {
  const amount = typeof input === "number" ? input : Number(typeof input === "string" && input.trim() ? input : NaN);
  if (!Number.isInteger(amount) || amount < GIVE_UNIT || amount % GIVE_UNIT !== 0) {
    return { ok: false, error: "1,000원 단위로, 1,000원부터 보탤 수 있어요" };
  }
  return { ok: true, value: amount };
}

/** DB 함수 give가 던지는 오류 문구를 화면 문구로 바꾼다. */
export function giveErrorMessage(message: string): string {
  if (message.includes("daily limit")) return `한 위시에는 하루 ${GIVE_DAILY_MAX}번까지 보탤 수 있어요`;
  if (message.includes("too much")) return "남은 목표보다 큰 금액이에요. 조금 줄여 주세요";
  if (message.includes("closed")) return "목표를 다 채워서 보태기가 닫혔어요";
  if (message.includes("owner cannot give")) return "내 위시에는 보탤 수 없어요";
  if (message.includes("invalid amount")) return "1,000원 단위로, 1,000원부터 보탤 수 있어요";
  if (message.includes("identity required")) return "닉네임을 2~10자(한글·영문·숫자)로 적어 주세요";
  return "기록하지 못했어요";
}
