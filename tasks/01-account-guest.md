```json
{
  "id": "T01",
  "behavior": "계정과 게스트 진입 (FR-01): 카카오·구글 로그인으로 가입하면 닉네임(2~10자)·친구 코드 6자리·깜고·방·옷장·기본 모자 No.01이 생기고, 로그아웃 후 다시 로그인해도 그대로다. 게스트는 닉네임만 넣고 기기에 게스트 토큰을 저장해 들어온다(게스트의 보태기는 T04). 자동 테스트용으로 개발·테스트 환경에서만 켜지는 이메일 로그인이 있고, 실서비스 빌드에서는 보이지 않는다",
  "verification": "node scripts/verify.mjs \"FR-01\" && npx playwright test -g \"FR-01\"",
  "state": "passing",
  "evidence": "report.md의 T01 구역(FR-01 pass, loop 3). 검증일 2026-12-09. verification: npm run build 뒤 exit 0, Vitest 39 통과 · 2 건너뜀(verify: 통과 (FR-01, 39개)), Playwright 7 passed"
}
```
