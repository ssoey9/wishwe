```json
{
  "id": "T06",
  "behavior": "친구와 위시 피드 (FR-20, 21): 친구 코드·초대 링크·보태기 후 제안으로 요청하고 서로 수락해야 친구이며 차단할 수 있다. 한쪽만 수락한 상태에서는 피드에 서로의 소식이 없다. 피드는 친구 소식만 시간순 20개씩이고 어디에도 금액이 없으며, 같은 위시에 1시간 안에 4명이 보태면 카드 1장으로 묶인다",
  "verification": "node scripts/verify.mjs \"FR-(20|21)\"",
  "state": "passing",
  "evidence": "report.md T06, 2026-12-10, verification 통과(FR-(20|21) 24개), evaluator 3종 PASS"
}
```
