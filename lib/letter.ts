// FR-16: 편지 규칙(500자, 편지지 4종, 소품 최대 3개)과 공개 시각. 순수 함수이고 시계는 받는다.
// 같은 규칙을 DB 함수 write_letter·read_letters(supabase/migrations/0005_letters_gift.sql)가 다시 검사한다.
import { kstDate } from "./wish";

export const LETTER_MAX = 500;
export const PROPS_MAX = 3;
export const PAPERS = [
  { id: "snow", name: "눈꽃" },
  { id: "check", name: "체크" },
  { id: "night", name: "별밤" },
  { id: "lined", name: "줄노트" },
] as const;
export const PROPS = [
  { id: "star", name: "별" },
  { id: "heart", name: "하트" },
  { id: "snowman", name: "눈사람" },
  { id: "ribbon", name: "리본" },
  { id: "flower", name: "꽃" },
  { id: "moon", name: "달" },
] as const;

/** 공개일 0시(KST)가 지났는가. 공개일 당일 0시 0분부터 true. */
export const isRevealed = (revealAt: string, now: Date) => kstDate(now) >= revealAt;

export type LetterValue = { body: string; paper: string; props: string[] };

export function validateLetter(input: { body: unknown; paper: unknown; props: unknown }): { ok: true; value: LetterValue } | { ok: false; error: string } {
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!body || body.length > LETTER_MAX) return { ok: false, error: `편지는 1~${LETTER_MAX}자로 적어 주세요` };
  const paper = PAPERS.find((p) => p.id === input.paper)?.id;
  if (!paper) return { ok: false, error: "편지지를 골라 주세요" };
  const props = Array.isArray(input.props) ? input.props : [];
  if (props.length > PROPS_MAX || props.some((p) => !PROPS.some((x) => x.id === p)) || new Set(props).size !== props.length) {
    return { ok: false, error: `소품은 최대 ${PROPS_MAX}개까지 붙일 수 있어요` };
  }
  return { ok: true, value: { body, paper, props } };
}

/** DB 함수가 던지는 오류 문구를 화면 문구로 바꾼다. */
export function letterErrorMessage(message: string): string {
  if (message.includes("sealed")) return "공개일 전에는 편지를 열 수 없어요";
  if (message.includes("owner cannot write")) return "내 위시에는 편지를 쓸 수 없어요";
  if (message.includes("identity required")) return "닉네임을 2~10자(한글·영문·숫자)로 적어 주세요";
  if (message.includes("wish not found")) return "편지를 받을 수 없는 위시예요";
  if (message.includes("banned word")) return "상처가 될 수 있는 말이 들어 있어요. 다른 말로 고쳐 주세요";
  return "편지를 보내지 못했어요";
}
