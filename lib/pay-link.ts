// FR-12: 송금 링크는 https이고 허용 도메인에 있는 주소만 받는다(DEC-030: qr.kakaopay.com 하나).
// 허용 목록은 여기 한 곳에 둔다. DB 함수 create_wish(0004_gives.sql)의 정규식이 같은 규칙을 다시 검사한다.
export const PAY_LINK_HOSTS: readonly string[] = ["qr.kakaopay.com"];

const CODE = /^\/[A-Za-z0-9_-]{1,100}$/;

/** 허용된 송금 링크면 정리한 주소를, 아니면 null. 호스트는 파싱한 뒤 정확히 같은지 본다(includes·endsWith 금지). */
export function parsePayLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const text = value.trim();
    const url = new URL(text);
    const ok =
      !text.includes("?") && // 빈 쿼리("x?")는 url.search가 ""라서 따로 거른다
      url.protocol === "https:" &&
      PAY_LINK_HOSTS.includes(url.hostname) &&
      !url.username && !url.password && !url.port && !url.search && !url.hash &&
      CODE.test(url.pathname);
    return ok ? url.href : null;
  } catch {
    return null;
  }
}

// DEC-040: 코드가 이보다 길면 금액이 들어간 링크일 수 있다(경고용 추정, 등록은 막지 않는다).
export const PAY_CODE_WARN_LENGTH = 12;

/** 입력한 송금 링크의 코드(qr.kakaopay.com/ 뒤)가 경고 기준보다 길면 true. */
export function payCodeTooLong(value: string): boolean {
  const code = /qr\.kakaopay\.com\/([^?#\s]*)/.exec(value)?.[1] ?? "";
  return code.length > PAY_CODE_WARN_LENGTH;
}
