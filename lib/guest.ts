import { parseNickname } from "./nickname";

// 게스트는 계정 없이 닉네임과 기기에 저장된 토큰(쿠키)만으로 들어온다.
export const GUEST_COOKIE = "wishwe_guest";

export type Guest = { token: string; nickname: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 쿠키 값을 읽는다. 모양이 맞지 않으면 null. */
export function parseGuest(raw: string | undefined): Guest | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { token, nickname } = value as Record<string, unknown>;
    const name = parseNickname(nickname);
    if (typeof token !== "string" || !UUID.test(token) || !name) return null;
    return { token, nickname: name };
  } catch {
    return null;
  }
}

/** 닉네임으로 들어온다. 이미 토큰이 있으면 그대로 두고 닉네임만 바꾼다. */
export function enterAsGuest(nickname: string, existing: Guest | null, newToken: () => string): Guest {
  return { token: existing?.token ?? newToken(), nickname };
}
