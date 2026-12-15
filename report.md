# REPORT — 위시위

task별 완료 지표와 기능별 상태다. `verifier` 에이전트가 loop마다 쓴다. task 하나에 구역 하나이고, 같은 task를 다시 검증하면 그 구역을 새 내용으로 바꾼다.

- 기능: FR 번호 (`features.json`의 `id`)
- state: `pass` / `fail` / `blocked` / `미검증`
- loop: 그 기능이 평가를 받은 횟수 (한 번에 통과하면 1)
- 비고: `문제 없음` 또는 `COMPOUND.md`의 해당 항목

## task# : T01

- 판정 : 완료
- 기능 : 1/1 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-01" && npx playwright test -g "FR-01"` — `npm run build` 통과 후 exit 0. Vitest 39 통과 · 2 건너뜀, `verify: 통과 (FR-01, 39개)`, Playwright 7 passed)
- 검증일 : 2026-12-09

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-01 | pass | 3 | 이번 loop의 세 리뷰에 BLOCKER·MAJOR, 실패한 테스트·시나리오가 없고 behavior 기준이 모두 충족이며 verification이 통과했다. 친구가 그대로 확인은 T06에서(DEC-012). 실제 소셜 계정으로 가입을 끝내는 흐름(`/auth/callback` 포함)은 DEC-002(승인)가 검증에서 뺐고, 인증 페이지로 이동하는 데까지만 확인했다. 이전 loop의 문제는 `COMPOUND.md`의 T01 · 공통 항목(body 글꼴·다크 규칙), T01 · FR-01 항목 2개(`/welcome` 주 버튼 아래 고정, 테스트 로그인이 꺼진 상태의 자동 테스트) 참고(세 항목 모두 FIX가 적혀 있다). 완료를 막지 않는 참고(MINOR)로 사람이 정할 것이 남았다: `/login`의 주 버튼 "카카오로 시작하기"가 아래에 고정되지 않음(static_reviewer 2번, e2e_tester 6번), 테스트 로그인을 켜고 끄는 방식(DEC-009 (4), 확인 대기. Vercel 밖 호스팅에서 `ENABLE_TEST_LOGIN=true`를 주면 보인다). 이전 기록은 fail(loop 2)였다 |

## task# : T02

- 판정 : 완료
- 기능 : 5/5 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-(03|04|05|06|25)"` exit 0, `verify: 통과 (FR-(03|04|05|06|25), 96개)`)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-03 | pass | 2 | 이전 fail 원인(가입 한도, 친구 방 구성)은 COMPOUND.md의 T02 · 공통 항목 참고(FIX 적용, 미해결 없음). 방 아래가 바닥색으로만 채워지는 점은 MINOR, T03에서 정리 |
| FR-04 | pass | 1 | 문제 없음 |
| FR-05 | pass | 2 | FR-03과 같음. COMPOUND.md의 T02 · 공통 항목 참고 |
| FR-06 | pass | 1 | 위시 공유 링크로 들어온 사람이 위시 카드까지 보는 확인은 T03에서(DEC-012). 친구인 계정이 '친구만' 방을 여는 확인은 T06에서. features.json은 T03까지 active |
| FR-25 | pass | 2 | FR-03과 같음. 표정 차이가 모자에 가려 잘 안 보이는 MINOR(e2e_tester 발견 1)는 완료를 막지 않음 |

## task# : T03

- 판정 : 완료
- 기능 : 4/4 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`npm run build` 성공, `node scripts/verify.mjs "FR-(07|08|09)"` exit 0 25개, `npx playwright test -g "FR-10"` 1 passed)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-07 | pass | 1 | 문제 없음 (MINOR: 제목 길이 UTF-16 계산, 서버 재검사는 DB가 하므로 안전) |
| FR-08 | pass | 1 | 문제 없음 |
| FR-09 | pass | 1 | DNS 리바인딩은 막지 못하는 알려진 한계(코드 shortcut 주석) |
| FR-10 | pass | 1 | 카카오톡 공유·스토리 이미지는 DEC-028(확인 대기)로 미구현, 확인 문장은 충족. 공유 클립보드 경로는 미실행 |

## task# : T04

- 판정 : 완료
- 기능 : 6/6 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`npm run build` 성공, `node scripts/verify.mjs "FR-(11|13|14|30)"` exit 0 10개, `npx playwright test -g "FR-(02|12)"` 3 passed)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-02 | pass | 1 | 클릭 4번, 가입 후 기록 이전 확인. MINOR(닉네임 칸 비워짐)는 완료를 막지 않음 |
| FR-11 | pass | 1 | MINOR(칩을 눌러도 이전 오류 문구가 남음). 서버는 재검사함 |
| FR-12 | pass | 2 | COMPOUND.md의 T04 · FR-12 항목 참고 (빈 쿼리 링크 수정, 시안 차이는 DEC-033 확인 대기·MINOR) |
| FR-13 | pass | 1 | 문제 없음 |
| FR-14 | pass | 1 | 문제 없음 (100%에서 닫히는 UI는 단위 테스트로 확인) |
| FR-30 | pass | 1 | 문제 없음. features.json은 T07까지 active |

## task# : T05

- 판정 : 완료
- 기능 : 5/5 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester FAIL(시안 불일치 MAJOR만, DEC-038 승인으로 알려진 차이 처리)
- verification : 통과 (`node scripts/verify.mjs "FR-(15|16|17|18|19)"` exit 0, 29개 통과, 2026-12-10 재실행)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-15 | pass | 2 | loop 1은 verification 실패였고 이번에 통과. 이 FR 자체의 지적은 없음 |
| FR-16 | pass | 4 | 기능·봉인 결함 없음(봉인 우회 insert는 loop 3에서 해소). /mailbox가 want5 시안과 다른 점은 DEC-038(승인)에 따라 시안 수준 화면을 만드는 후속 task 몫. COMPOUND.md의 T05 · FR-16, FR-17 항목 참고 |
| FR-17 | pass | 4 | 기능 결함 없음. /w/[id]/open이 want3 시안과 다른 점(아이템 그림·조명·주 버튼)은 DEC-038(승인)에 따라 후속 task 몫. COMPOUND.md의 T05 · FR-16, FR-17 항목 참고 |
| FR-18 | pass | 2 | 문제 없음 (아이템 그림은 자리 표시) |
| FR-19 | pass | 2 | 참여자별 알림은 Integration으로 확인. 친구 피드는 DEC-037 |

### 미확인 (완료를 막지 않음)
- 운영 DB에서 dev_flags에 reveal 줄이 없을 때 dev_reveal_today가 거절되는지(운영 DB 없음, DEC-038).
- 새 화면(/mailbox, /w/[id]/letter, /w/[id]/open)의 prefers-reduced-motion.
- 이번 재판정에서 E2E(e2e/letter.spec.ts)는 다시 돌리지 않았다. loop 3의 e2e_tester 결과(기능 통과, 시안 불일치만 MAJOR)를 따랐다.
- COMPOUND.md의 시안 불일치 항목은 `FIX : 미해결` 문구가 그대로다. 사용자의 DEC-038 승인으로 후속 task로 넘어갔으므로 완료로 보지만, compound가 문구를 갱신해야 한다.

## task# : T06

- 판정 : 완료
- 기능 : 2/2 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-(20|21)"`, 24개 통과)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-20 | pass | 1 | 문제 없음. 요청·수락·차단·초대 링크·보태기 후 제안 확인. FR-01의 "친구가 그대로"와 FR-06의 '친구만' 방 확인도 e2e에서 통과 |
| FR-21 | pass | 1 | 문제 없음. 묶음·금액 없음은 Unit/Integration과 수동 확인. 20개 이상 무한 스크롤 화면 확인은 Unit만 근거(미실행) |

### 참고 (완료를 막지 않음, MINOR)
- 쪽 경계에서 같은 시각 소식이 빠질 수 있다는 추정(unit_tester 1번, 0009_friends_feed.sql 258행).
- 친구 방에 보태기·편지 버튼 없음, 묶음 카드에 얼굴 1개, 차단 확인 창 없음, 공유 버튼 대체 경로 없음(e2e_tester 1~4번). 탭 바는 T09.

## task# : T10

- 판정 : 완료
- 기능 : 2/2 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-12"` 9개 통과, `npx playwright test -g "FR-12"` 3개 통과, build 성공)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-12 | pass | 2 | loop 1 가림 MAJOR를 pb-40으로 해결. COMPOUND.md의 T10 · FR-12 항목 참고 |
| FR-11 | pass | 2 | 보태기 화면 금액 안내 문구. loop 1은 task 단위 MAJOR로 fail, 이번에 해소. COMPOUND.md의 T10 · FR-12 항목 참고 |

## task# : T07

- 판정 : 완료
- 기능 : 4/4 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`npm run build` 통과, `node scripts/verify.mjs "FR-(22|23|29|30)"` 13개 통과, `npx playwright test -g "FR-(22|23|29)"` 3개 통과)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-22 | pass | 3 | COMPOUND.md의 T07 · FR-22 항목 참고 |
| FR-23 | pass | 2 | 문제 없음 |
| FR-29 | pass | 3 | 신고 3회 자동 숨김은 유닛 테스트로 확인(E2E 미실행). COMPOUND.md의 T07 · FR-29 항목 참고 |
| FR-30 | pass | 3 | KST 자정 경계 단위 테스트 없음(시계 주입 불가, DEC-045의 알려진 한계). DEC-045는 확인 대기. COMPOUND.md의 T07 · FR-30 항목 참고 |

- FR-24는 DEC-041로 T07에서 빠졌고 features.json에서 blocked로 남아 있다(별도 task 필요).

## task# : T11

- 판정 : 완료
- 기능 : 1/1 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-23"` 4개 통과, exit 0)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-23 | pass | 1 | 문제 없음. 차단 화면 경로는 UI 미실행, Integration 테스트로 확인. MINOR 2건과 방문자가 주인을 차단한 방향(양방향 검사)은 참고용 |

## task# : T08

- 판정 : 완료
- 기능 : 2/2 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-(26|27)"` 14개 통과, exit 0)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-26 | pass | 1 | 문제 없음. 장식 렌더 상한 12(DEC-047, 확인 대기)는 MINOR 참고용. 계절 경계는 유닛 테스트로 확인 |
| FR-27 | pass | 1 | 문제 없음. 초대 판정 근사·hat_09 테스트 부재는 DEC-047(확인 대기)에 기록된 MINOR 참고용 |

## task# : T12

- 판정 : 완료
- 기능 : 1/1 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-27"` 16개 통과, exit 0)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-27 | pass | 1 | 사용자 요청(시즌 일반화)으로 0015가 season_of·gave_in_season·hat_seasons로 바꿨다(DEC-049 승인, DEC-051). 봄 보태기로 hat_09가 풀리는 끝에서 끝은 DB 시각이 겨울이라 미실행이나, DEC-049(승인)가 검증에서 뺀 한계라 예외 3으로 pass. 이전 중단 기록(loop 3, 미검증)에서 새로 시작한 loop. COMPOUND.md의 T12 · FR-27 항목 참고 |

- 참고: COMPOUND.md의 T12 · FR-27 항목에 `FIX : 미해결` 문구가 남아 있으나 내용은 위 봄 끝에서 끝 한계이고 DEC-049 승인으로 검증 제외가 됐다. 봄(3.20 이후)에 한 번 수동 확인한다. DEC-051은 확인 대기.
- MINOR(참고용): lib/hat-unlock.edge.test.ts의 조건부 단언은 season-hats.edge.test.ts가 메운다. lib/season.ts의 미커밋 주석 변경은 T12 소관이 아니다.

## task# : T13

- 판정 : 완료
- 기능 : 3/3 pass
- evaluator : static_reviewer PASS · unit_tester PASS · e2e_tester PASS
- verification : 통과 (`node scripts/verify.mjs "FR-(13|14) 게이지"` 5개 통과, build 후 `npx playwright test -g "FR-08 게이지"` 1개 통과)
- 검증일 : 2026-12-10

| 기능 | state | loop | 비고 |
|---|---|---|---|
| FR-08 | pass | 1 | 세 구간 폭·문구 유닛과 E2E 통과. COMPOUND.md의 T13 · FR-08 항목 참고 |
| FR-13 | pass | 1 | owner_wish_stats 주인만 행, anon 거절, 손님 화면에 금액 없음 |
| FR-14 | pass | 1 | 진행률 70% 테스트 통과 |

- loop 2에서 전체 `npm test` 49개 파일 281개 통과. loop 1의 병렬 가입 실패는 재현되지 않았다(COMPOUND.md T13 · 공통 항목).
- 참고(MINOR): e2e_tester 발견 1(친구 방의 want2 카드 겹침·고정 보태기 버튼 없음)은 변경 전부터의 상태이고 T13 behavior 밖이다.
