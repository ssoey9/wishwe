type Env = Record<string, string | undefined>;

/**
 * 자동 테스트용 이메일 로그인(DEC-002)을 켤지 정한다.
 * 개발 서버이거나 ENABLE_TEST_LOGIN=true일 때만 켜지고, Vercel 실서비스 배포에서는 항상 꺼진다.
 */
export function isTestLoginEnabled(env: Env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env.NODE_ENV === "development" || env.ENABLE_TEST_LOGIN === "true";
}
