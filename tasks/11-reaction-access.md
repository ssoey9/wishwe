```json
{
  "id": "T11",
  "behavior": "리액션 접근·차단 검사 보강 (FR-23): DB 함수 react는 로그인한 계정 가운데 위시 주인이 차단하지 않은 계정만 받는다(방을 볼 수 있는 친구·'링크' 방 방문자, 위시 공유 링크로 들어온 로그인 계정은 DEC-020대로 누를 수 있다). 주인이 차단한 계정이 위시 ID로 react를 부르면 'wish not found'로 거절되고 리액션 수는 그대로 0이다. 차단되기 전에 남긴 리액션은 지워지지 않고 수 1로 남는다. 로그인하지 않은 호출도 거절된다. 친구(수 0 → 1)와 위시 링크로 들어온 비친구 로그인 계정(1 → 2)은 누를 수 있고 같은 사람이 두 번 눌러도 수는 1만 오른다. get_reactions와 1인 1위시 1개 규칙은 그대로다. 새 마이그레이션 supabase/migrations/0012_*.sql로만 바꾸고 0010·0011은 고치지 않는다(node scripts/db.mjs push --dry-run으로 먼저 확인). 새 화면은 없다. 금액 비공개·70% 규칙·아이템 필수는 그대로다",
  "verification": "node scripts/verify.mjs \"FR-23\"",
  "state": "passing",
  "evidence": "report.md T11, 2026-12-10, verify.mjs \"FR-23\" 4개 통과"
}
```
