// FR-01: 닉네임 2~10자(한글·영문·숫자). DB의 users.nickname check와 같은 규칙이다.
const NICKNAME = /^[가-힣a-zA-Z0-9]{2,10}$/;

export const NICKNAME_RULE = "닉네임은 한글·영문·숫자 2~10자로 적어 주세요";

/** 앞뒤 공백을 뗀 닉네임을 돌려주고, 규칙에 맞지 않으면 null. */
export function parseNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nickname = raw.trim();
  return NICKNAME.test(nickname) ? nickname : null;
}
