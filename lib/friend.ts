// FR-20: 친구 코드 형식과 오류 문구. 요청·수락·차단의 규칙은 DB 함수(0009_friends_feed.sql)가 다시 검사한다.

/** 친구 코드: 헷갈리는 글자(I, O, 0, 1)를 뺀 6자(0001_accounts.sql의 check와 같다). 소문자·앞뒤 공백은 받아 준다. */
export function parseFriendCode(value: unknown): string | null {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
}

export const FRIEND_CODE_RULE = "친구 코드는 영문 대문자와 숫자 6자예요";

export function friendErrorMessage(message: string): string {
  if (message.includes("unknown code")) return "그 코드의 친구를 찾지 못했어요";
  if (message.includes("invalid target")) return "나에게는 요청할 수 없어요";
  if (message.includes("already friends")) return "이미 친구예요";
  if (message.includes("blocked")) return "요청할 수 없는 사이예요";
  return "요청하지 못했어요";
}
