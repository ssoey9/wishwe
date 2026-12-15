```json
{
  "id": "T07",
  "behavior": "방명록·리액션·금지어 (FR-22, 23, 29, 30): 방명록(스티커 1개 + 40자)은 남기면 주인 방 보드에 바로 보이고 주인이 숨길 수 있으며 하루 5개까지다. 리액션 3종은 1인 1위시 1개라 두 번 눌러도 수는 1만 오른다. 금지어가 든 편지·방명록·인증은 저장되지 않고 신고 3회 누적이면 자동으로 숨겨진다. (달성 공유 카드 FR-24는 DEC-041로 이 task에서 뺐다)",
  "verification": "node scripts/verify.mjs \"FR-(22|23|29|30)\" && npx playwright test -g \"FR-(22|23|29)\"",
  "state": "passing",
  "evidence": "report.md T07, 2026-12-10, verify.mjs FR-(22|23|29|30) 13개 통과 + playwright FR-(22|23|29) 3개 통과"
}
```
