```json
{
  "id": "T12",
  "behavior": "모자 시즌 한정 해금을 시즌 전체로 일반화한다 (FR-26, FR-27, DEC-048, DEC-049): 이미 적용된 0014는 고치지 않고 새 마이그레이션 0015로 한다. (1) 시각을 받는 순수 DB 함수 season_of(timestamptz)가 KST 기준으로 네 시즌 이름(winter, spring, summer, fall)을 돌려준다. SPEC FR-26의 시작일(겨울 12.1, 봄 3.20, 여름 7.1, 가을 10.1)부터 다음 시즌 시작일 전날까지다(DEC-048): 12.1~3.19 겨울, 3.20~6.30 봄, 7.1~9.30 여름, 10.1~11.30 가을. 경계는 lib/season.ts의 seasonOf와 같다. (2) gave_in_season(p_season text)은 호출한 계정 본인이 그 시즌 안에 한 보태기가 1회 이상인지 돌려준다(season_of(gives.created_at)로 판단, gives.amount는 읽지 않는다, 남의 기록은 볼 수 없다). (3) unlock_hats()의 hat_09 조건은 gave_in_season('spring')이다. 시즌 한정 모자와 시즌의 짝은 한 곳에서만 정해 나중에 모자를 더할 때 그 짝만 더하면 되게 한다(새 모자는 만들지 않는다). is_spring_kst는 0015에서 없앤다. (4) 12월 보태기만 한 계정은 hat_09가 풀리지 않는다. hat_06·07·08 조건과 한 번 풀린 모자가 옷장에 남는 동작은 그대로다. (5) 테스트: 네 시즌의 모든 경계(11.30/12.1, 3.19/3.20, 6.30/7.1, 9.30/10.1)를 KST 0시 직전·직후로 확인하고, UTC로는 전날이지만 KST로는 다음 날인 시각도 확인한다. season_of가 lib/season.ts의 seasonOf와 1년 내내 같은 값을 주는지 날짜마다 대조한다. 지금(겨울)의 실제 보태기 뒤에 gave_in_season('winter')는 true, 'spring'은 false임을 확인한다. 봄에 실제 보태서 hat_09가 풀리는 끝에서 끝은 DB 시각이 봄이 아니라 지금은 자동으로 만들 수 없으니 정직하게 보고하고, 같은 함수 경로(보태기 -> season_of -> gave_in_season)는 지금 시즌으로 이미 확인됨을 근거로 적는다. 시즌 나무 코드(lib/season.ts), 장식, 다른 모자 조건, 초대 가입 판정(DEC-048 3번 보류)은 건드리지 않는다. 금액 비공개·70% 규칙·아이템 필수는 그대로다",
  "verification": "node scripts/verify.mjs \"FR-27\"",
  "state": "passing",
  "evidence": "report.md T12, 2026-12-10, verify FR-27 16개 통과. 봄 끝에서 끝은 DEC-049 승인 한계"
}
```
