```json
{
  "id": "T10",
  "behavior": "송금 링크 안내와 경고 (FR-12, FR-11): 위시 등록 화면(/wish/new)에 '받을 금액은 비워 두고 복사해 주세요'가 항상 보인다. 송금 링크 입력의 코드(qr.kakaopay.com/ 뒤)가 12자를 넘으면(예: 가짜 코드 FAKECODE12345678 16자) '금액이 들어간 링크일 수 있어요. 받을 금액을 비우고 다시 복사해 주세요' 경고가 뜨고, 12자 이하(FAKECODE1 9자, 12자 경계)면 경고가 없다. 경고가 떠도 등록은 막히지 않고 그대로 된다. 보태기 화면(/w/[id]/give)에 '카카오페이에서 방금 정한 금액과 같은 금액을 입력해 주세요'가 보인다. 경고 기준 12는 상수 한 곳에만 있다. 서버 검사(lib/pay-link.ts의 parsePayLink, DB 함수 create_wish의 정규식)는 바뀌지 않는다: 코드가 16자인 링크도 등록된다. 테스트에는 가짜 코드만 쓴다. 금액 비공개·70% 규칙·아이템 필수는 그대로다",
  "verification": "node scripts/verify.mjs \"FR-12\" && npx playwright test -g \"FR-12\"",
  "state": "passing",
  "evidence": "report.md T10, loop 2, 2026-12-10, verify FR-12 9개 통과 + playwright -g FR-12 3개 통과"
}
```
