```json
{
  "id": "T03",
  "behavior": "위시 등록과 공유 (FR-07, 08, 09, 10): 이름·가격(10,000~2,000,000원)·사진 또는 링크가 없으면 서버가 거절하고, 진행 중 위시는 1인 1개, 공개일은 내일~60일 이내다. 목표는 상품가×0.7을 1,000원 단위로 올림한다(200,000 → 140,000, 99,000 → 70,000). 링크 가져오기(3초 제한)가 실패해도 직접 입력으로 만들 수 있다. /w/[id]로 들어오면 그 위시 카드가 걸린 방이 열린다",
  "verification": "node scripts/verify.mjs \"FR-(07|08|09)\" && npx playwright test -g \"FR-10\"",
  "state": "passing",
  "evidence": "report.md T03, 2026-12-10, verification 통과 (verify FR-(07|08|09) 25개, playwright FR-10 1 passed)"
}
```
