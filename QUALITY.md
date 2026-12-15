# QUALITY — 위시위

세션의 최종 보고서다. `cleaner` 에이전트가 `task-loop`의 마지막 단계에서 쓴다. 사람이 지금까지 만든 기능의 상태를 확인하는 용도다.

- 등급: 다섯 항목이 모두 좋은 값이면 A, 하나가 아니면 B, 둘이면 C, 셋 이상이거나 Verification passing이 No면 D
- 좋은 값: Verification passing Yes · Agent understandable Yes · Test stability Stable · Architecture boundaries Compliant · Code conventions Followed

## Session Exit Checklist

(2026-12-10 · T13 passed 뒤. make가 없어 `npm run check`와 개별 명령 사용)

- [x] build pass (`npm run build`)
- [x] 모든 test pass (`npm test` 281개 중 첫 실행에서 `lib/account.test.ts` FR-01 가입 1개가 30초 시간 초과, 단독 재실행 2개 통과. 나머지 280개 통과. `npx playwright test` 34개 통과)
- [x] lint·typecheck pass (`npm run lint`, `npm run typecheck`)
- [x] Feature list 업데이트 완료 (T13 task 파일 `passing`, features.json FR-08·13·14 `passing`/pass, report.md T13 완료가 일치)
- [x] 버그 없음 (`console.log`, `debugger`, `TODO`, `FIXME`) — `app/`, `lib/`, `e2e/`에서 0건
- [x] start up path가 준비되어 있음 (`bash -n init.sh` 통과, `npm run dev`로 `/login` 200, 종료 후 3000번 포트 LISTEN 0)

판정: 세션 종료 가능 (FR-01 가입 테스트는 T12 때와 같은 가입 속도 제한 계열의 간헐 실패이고 코드는 바뀌지 않았다)

## Quality Document

(2026-12-10 · T13 passed 뒤 T13 추가. 이전 항목은 T12 뒤 전체 재평가 그대로, 이번 `npm run check`에서 다른 task의 테스트는 FR-01 간헐 실패 외 통과)

### T00 초기화 · FR 없음 (Quality: B)

- 2026-12-09 평가 그대로(Code conventions 미확인). 이번 `make check`에서 `e2e/init.spec.ts` 통과

### T01 계정과 게스트 진입 · FR-01 (Quality: C)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Flaky
- Architecture boundaries: Compliant
- Code conventions: 미확인
- 비고: 이번 `npm test`에서 `lib/account.test.ts` FR-01 가입이 30초 시간 초과로 실패했고 코드 변경 없이 단독 재실행에서 통과했다(COMPOUND.md에 가입 속도 제한 기록). Playwright FR-01 테스트는 통과. Code conventions는 T01 리뷰 원문을 확인하지 못했다(lint·typecheck는 통과)

### T02 내 방 = 프로필 · FR-03, 04, 05, 06, 25 (Quality: B)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Flaky
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `COMPOUND.md`에 Supabase 가입 한도(`over_request_rate_limit`)로 같은 코드의 결과가 달랐다는 기록이 있어 Flaky로 둔다(재시도 간격만 늘렸다). 이번 `make check`는 통과. FR-06은 `active`(친구인 계정이 방을 여는 확인은 T06). 열린 MINOR: FR-25 표정 차이가 기본 모자에 가려 잘 안 보임

### T03 위시 등록과 공유 · FR-07, 08, 09, 10 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `node scripts/verify.mjs "FR-(07|08|09)"` 두 번 모두 통과(25개), FR-10 E2E 통과, `make check` 통과. `ARCHITECTURE.md`에 `wish.ts`·`wishes.ts`·`product-link.ts`·`w/`·`wish/new`·`0003_wishes.sql`이 있고 DEC-027·028이 `DECISION.md`에 있다. static_reviewer PASS(MINOR 2: 제목 길이 UTF-16 계산, 카카오톡 공유·스토리 이미지 미구현 DEC-028). 알려진 한계: DNS 리바인딩 미방어(코드 shortcut 주석)

### T04 보태기·송금·금액 비공개 · FR-02, 11, 12, 13, 14, 30 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `node scripts/verify.mjs "FR-(11|13|14|30)"` 두 번 모두 10개 통과, `npx playwright test -g "FR-(02|12)"` 3개 통과, `npm run check` 2회 통과. `ARCHITECTURE.md`에 `give.ts`·`gives.ts`·`pay-link.ts`·`w/[id]/give`·`0004_gives.sql`이 있다. static_reviewer PASS(MINOR 2). 열린 것: give 화면이 시안(시트형)과 달라 DEC-033 확인 대기, 주인에게 "보태기" 버튼을 숨기는 변경은 테스트 없음, `validateAmount("1e3")`는 통과하나 DB가 정수만 받음. 송금 링크는 사용자 링크 `qr.kakaopay.com`이 데스크톱에서 404 제목으로 열림(외부 링크, 폰에서 확인 필요)

### T05 편지·선물 도착·아이템 · FR-15, 16, 17, 18, 19 (Quality: B)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Not followed
- 비고: report.md 완료(DEC-038 승인으로 시안 불일치는 후속 task), 이번 `npm run check` 통과. Code conventions: 이미 적용된 `supabase/migrations/0008_dev_reveal_guard.sql`을 고쳤다(DEC-038에 이유). 열린 것: DEC-036 문구가 DEC-038과 어긋남, 새 화면의 `prefers-reduced-motion` 미확인, `/mailbox`·`/w/[id]/open` 시안 수준 화면은 후속 task

### T06 친구와 위시 피드 · FR-20, 21 (Quality: B)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Not followed
- 비고: `node scripts/verify.mjs "FR-(20|21)"` 두 번 모두 24개 통과, `npm run check` 통과(lint·typecheck 포함). Code conventions: static_reviewer 3번 `app/feed/feed-list.tsx:33-46` `<ul>` 안 들여쓰기 미정리(MINOR). 열린 MINOR: 쪽 경계에서 같은 시각 소식 누락 가능(`0009_friends_feed.sql:258`, 추정), 친구 방에 보태기·편지 버튼 없음, 묶음 카드 얼굴 1개, 차단 확인 창 없음, 공유 버튼 대체 경로 없음, 무한 스크롤 E2E 없음, 4명 묶음 E2E 없음(Unit/Integration만). 탭 바는 T09

### T10 송금 링크 안내와 경고 · FR-12, FR-11 (Quality: B)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Not followed
- 비고: `node scripts/verify.mjs "FR-12"`와 `npx playwright test -g "FR-12"`를 두 번씩 돌려 모두 exit 0(verify 9개, E2E 3개). `npm run check` 통과. 경고 기준 12는 `lib/pay-link.ts`의 `PAY_CODE_WARN_LENGTH` 한 곳, 서버 검사는 그대로(16자 링크 등록됨). Code conventions: static_reviewer PASS이나 MINOR 1건이 열려 있다(`lib/pay-link.unit-extra.test.ts:9` 입력이 읽기 어려움, 조치 필수 아님). loop 1의 고정 버튼 가림 MAJOR는 `pb-40`과 375x667 E2E로 해소. 리뷰가 언급한 E2E 간헐 실패 3건은 이번 확인에서 재현되지 않았다. 열린 것: DB `create_wish` 정규식은 통합 환경 미실행(코드 변경 없음), give 화면 시안 차이는 DEC-033

### T07 방명록·리액션·금지어 · FR-22, 23, 29, 30 (Quality: B)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Flaky
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: task 파일 `verification`(`verify.mjs "FR-(22|23|29|30)"` 13개 + `playwright -g "FR-(22|23|29)"` 3개)을 두 번 돌려 모두 exit 0, `npm run check` 통과. `ARCHITECTURE.md`에 `guestbook.ts`·`reactions.ts`·`guestbook.spec.ts`·0010·0011(이번에 0011·spec 줄 추가)이 있고 DEC-041~045가 `DECISION.md`에 있다. Flaky: generator의 첫 Playwright 실행에서 3개가 실패했다가 재실행에서 통과했고(원인 미확인) unit_tester의 `npm test`에서 FR-01 Integration이 30초 타임아웃으로 두 번 실패했다가 단독 실행에서 통과했다. 이번 cleaner 실행은 모두 통과. FR-24는 DEC-041로 빠져 `blocked`. 열린 MINOR(`react`의 차단 검사는 T11 0012로 해소): `write_guestbook` 동시 요청 시 5개 초과 가능, KST 자정 경계 테스트 없음(DEC-045), 신고 버튼 피드백 없음·주인 보드에 신고 없음, 390px에서 리액션 칩 줄바꿈, 편지·인증 금지어 화면 확인 안 함

### T11 리액션 접근·차단 검사 · FR-23 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `node scripts/verify.mjs "FR-23"`을 두 번 돌려 모두 exit 0(4개), `npm run check` 통과. `ARCHITECTURE.md`에 0012 줄을 이번에 추가했고 DEC-046(확인 대기)이 `DECISION.md`에 있다. static_reviewer PASS(MINOR 2: 차단 전 한 번도 안 누른 계정의 거절 단언 없음, task 파일 untracked로 diff 대조 불가). 열린 것: `react`는 방문자가 주인을 차단한 방향도 거절(양방향), `get_wish`는 차단된 계정에게도 카드를 보여 줌(범위 밖), UI로 차단 계정의 리액션 시도는 미실행(Integration으로 확인), FR-24는 `blocked` 그대로

### T08 계절 나무와 모자 해금 · FR-26, 27 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `node scripts/verify.mjs "FR-(26|27)"`를 두 번 돌려 모두 통과(14개), `npm run check` 통과. `ARCHITECTURE.md`에 `season.ts`·0013이 있고 DEC-047(확인 대기)이 `DECISION.md`에 있다. static_reviewer PASS(MINOR 4). Stable: generator가 병렬 실행 flaky를 말했으나 `report.md`·`COMPOUND.md`에 기록이 없고 evaluator와 이번 실행은 모두 통과. 열린 것: 장식 렌더 상한 12(`app/_components/room.tsx:24`, DEC-047), 초대 판정은 24시간 근사(`0013_hat_unlocks.sql:24-28`), hat_09 조건은 T12가 시즌 일반화로 대체, 테스트 이름 `lib/hat-unlock.test.ts:51` 불일치, 서랍·장식 12개 화면 미확인

### T12 모자 시즌 한정 해금 일반화 · FR-27 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: `node scripts/verify.mjs "FR-27"` 두 번 모두 16개 통과. `ARCHITECTURE.md`에 0014~0016과 `season-hats.edge.test.ts`를 이번에 추가했고 DEC-049·051이 `DECISION.md`에 있다. 시즌 경계는 `season_of` 한 곳, 모자와 시즌의 짝은 `hat_seasons` 한 곳이다. static_reviewer PASS(MINOR 2: `lib/hat-unlock.edge.test.ts`의 조건부 단언은 `season-hats.edge.test.ts`가 메움). 열린 것: 봄에 실제로 보태서 hat_09가 풀리는 end-to-end는 DB 시각이 겨울이라 미실행(DEC-049 한계, 봄 3.20 이후 수동 확인), DEC-051 확인 대기

### T13 위시 게이지 세 구간 막대 · FR-08, 13, 14 (Quality: A)

- Verification passing: Yes
- Agent understandable: Yes
- Test stability: Stable
- Architecture boundaries: Compliant
- Code conventions: Followed
- 비고: task 파일의 `verification`(`verify.mjs "FR-(13|14) 게이지"` 5개 + `playwright -g "FR-08 게이지"` 1개)을 두 번 돌려 모두 통과. `ARCHITECTURE.md`에 0017을 이미 반영했고 `give.ts` 줄에 `gaugeOf`와 gauge 테스트 2개를 이번에 추가했다. 합계·참여자 수는 `owner_wish_stats`(주인만, anon 거절)로만 내려간다. static_reviewer PASS(MINOR 1: `app/w/[id]/give/page.tsx:43`, `app/w/[id]/open/gift-form.tsx:21`에 '% 모였어요' 문구가 남음). 열린 것: e2e_tester 발견 1(친구 방에 want2의 카드 겹침·고정 보태기 버튼 없음, 변경 전부터)

## Cleanup 기록

### 2026-12-10 · T12 passed 뒤

- 지운 것: `test-results/`(git 무시 폴더, e2e_tester 캡처), `.playwright-mcp/`(콘솔 로그·스냅샷). `playwright-report/`, `.vitest/`, 루트 `*.log`는 없었다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `next-env.d.ts`, `tsconfig.tsbuildinfo`, `supabase/.temp/`(지우지 않는 목록 또는 도구 생성물)
- 지우지 못한 것: Supabase의 테스트 계정(`@wishwe.test`, 서비스 키 없음)
- 확인 필요: 없음
- periodic: `ARCHITECTURE.md`의 migrations 줄에 0014~0016, `lib/season.ts` 줄에 `season-hats.edge.test.ts`를 추가했다(문서만 수정, 파일 삭제 없음)
- 구조 이슈: 코드로 고칠 것은 이번에 새로 찾지 못했다. 이전에 적힌 열린 MINOR는 각 모듈 비고에 있다

### 2026-12-10 · T13 passed 뒤

immediate cleanup

- 지운 것: `test-results/`, `.playwright-mcp/`. Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 `@wishwe.test` 계정(검수친구 e2e-rev-t13b 등)과 e2e_tester가 만든 위시·보태기(서비스 키 없음)
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md` `lib/give.ts` 줄에 `gaugeOf`와 gauge 테스트 2개를 추가했다(문서만 수정, 파일 삭제 없음). 새 구조 이슈 없음
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task(T11·T12·T13)에서 단독 발견 0으로 확정된 장치가 없고 끈 상태 시험도 하지 않았다. 애매하면 유지. 표는 아래 2026-12-10 표 그대로

## Harness benchmark

(2026-12-10) passed task는 T08·T11·T12 등 3개 이상이나, COMPOUND.md의 ERROR 줄은 대부분 evaluator 2~3명이 함께 찾은 것으로 적혀 있고 장치별 단독 발견·늘린 loop를 구분할 근거가 없다. 끈 상태 확인도 하지 않았다. 애매하면 유지하므로 이번에는 삭제하지 않는다.

| 장치 | 단독 발견 | 공동 발견 | 늘린 loop | 판정 | 근거 |
|---|---|---|---|---|---|
| static_reviewer | 미집계 | 다수 | 0 | 유지 | T12 MINOR를 unit_tester와 함께 지적, 단독 근거 없음 |
| unit_tester | 미집계 | 다수 | 0 | 유지 | T12 loop 1 앞 `letters.edge` 간헐 실패 등 테스트 결함 발견 |
| e2e_tester | 미집계 | 다수 | 0 | 유지 | T07·T05의 MAJOR(링크 없음, 버튼 가림)를 단독으로 찾은 기록이 있음 |
| compound | 해당 없음 | 해당 없음 | 0 | 유지 | 발견 장치가 아니라 기록 장치, 끈 상태 미확인 |
| progress_tracker | 해당 없음 | 해당 없음 | 0 | 유지 | 위와 같음 |
| planner | 해당 없음 | 해당 없음 | 0 | 유지 | 위와 같음 |
| scripts/·init.sh | 해당 없음 | 해당 없음 | 0 | 유지 | verify.mjs가 verification에 쓰이고 init.sh는 start up path |

### 2026-12-10 · T12 aborted 뒤

- 지운 것: 없음(aborted라 다음 loop의 증거로 남긴다)
- 남긴 것: `test-results/`, 수동 테스트 계정 `e2e-manual-t12a@wishwe.test`(Supabase에 남아 있고 지울 수단이 없다), 미커밋 변경(task 12 파일, 0014 마이그레이션 등)

### 2026-12-10 · T07 blocked 뒤

- 아무것도 지우지 않았다(blocked라 다음 loop의 증거로 남김). `test-results/`, `.playwright-mcp/` 등은 그대로
- 지우지 못한 것: Supabase의 테스트 계정(`@wishwe.test`). 서비스 키가 없다
- periodic cleanup과 harness benchmark는 하지 않았다(passed가 아님)

### 2026-12-09 · T01 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(`.last-run.json` 1개), `.playwright-mcp/`(콘솔 로그 18개, 페이지 스냅샷 82개)
- 없어서 지울 것이 없던 것: `playwright-report/`, `.vitest/`, 루트의 `*.log`, git이 추적하지 않는 임시 파일
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`(지우지 않는 목록), `next-env.d.ts`, `tsconfig.tsbuildinfo`(빌드 도구의 생성물)
- 지우지 못한 것: Supabase의 테스트 계정(`@wishwe.test`). 서비스 키가 없어 지울 수단이 없다. 이번 확인(`npm run check` 2회, `verification` 1회)에서도 계정이 더 만들어졌다(개수는 세지 않았다)
- 확인 필요: 없음

periodic cleanup (구조 정리)

- 지운 것: `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg`. create-next-app의 기본 파일이고, git이 추적하는 파일 전체에서 참조가 0건이다. 비게 된 `public/` 폴더도 지웠다(에셋 자리 `public/assets/`는 만들 때 다시 생긴다)
- 고친 것: `ARCHITECTURE.md` 2장의 폴더 구조를 실제에 맞췄다. `images/` 추가, `app/actions.edge.test.ts`·`app/favicon.ico`·`app/login/`의 파일 2개·`lib/`의 테스트 파일 8개·`supabase/migrations/0001_accounts.sql` 추가, `public/` 줄 삭제
- 정리 뒤 `npm run check`가 exit 0이다
- 이 두 가지(`ARCHITECTURE.md` 수정, `public/` 삭제)는 커밋하지 않고 작업 폴더에 남겼다. 되돌리려면 `git restore ARCHITECTURE.md public/`

### 2026-12-10 · T03 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷), `.playwright-mcp/`(콘솔 로그). 체크리스트의 Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 테스트 계정(`@wishwe.test`). 서비스 키가 없다
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`가 T03 파일(`wish.ts`·`wishes.ts`·`product-link.ts`·`w/`·`wish/new`·`wish-card.tsx`·`0003_wishes.sql`·`wish.spec.ts`)을 이미 반영하고 있다. 지운 파일 없음. 쓰이지 않는 export는 이번에 전수 검사하지 않았다
- 새 구조 이슈: 없음. 앞의 구조 이슈 목록(T01 뒤)은 다시 확인하지 않았다
- harness benchmark: 삭제 없음(아래 표). 커밋 없음

### 2026-12-10 · T04 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷), `.playwright-mcp/`(콘솔 로그·스냅샷). Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`. 작업 중인 사용자 변경(`app/_components/kkamgo*.tsx`, `public/assets/kkamgo/walk_01.png`, `PROGRESS.md`)은 건드리지 않았다
- 지우지 못한 것: Supabase의 테스트 계정(`@wishwe.test`)과 e2e_tester가 만든 위시·보태기(주인 e2e-owner-0001@wishwe.test). 서비스 키가 없다
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`가 T04 파일을 이미 반영한다. 지운 파일 없음. 새 구조 이슈 없음. 앞의 구조 이슈 목록은 다시 확인하지 않았다
- harness benchmark: 삭제 없음, 커밋 없음(아래 표)

### 2026-12-10 · T07 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷과 `npm run check` 결과), `.playwright-mcp/`. Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 `@wishwe.test` 테스트 계정과 e2e_tester가 만든 방명록·리액션(서비스 키 없음)
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`에 `0011_guestbook_fixes.sql`과 `e2e/guestbook.spec.ts` 줄을 추가했다(문서만 수정). 지운 파일 없음. 새 구조 이슈 없음(`lib/guestbook.ts` 49줄, `guestbook.tsx` 55줄). 쓰이지 않는 export는 전수 검사하지 않았다
- Quality Document: T07만 새로 평가했다. 이전 task는 이번 `npm run check` 통과로 그대로 둔다
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task는 T06·T10·T07. T07에서 `unit_tester`가 금지어 줄바꿈 우회·이모지 글자 수·하루 한도 범위를 단독으로 찾아 loop를 늘렸고, `e2e_tester`는 신고 피드백·칩 줄바꿈을 단독으로 찾았다. `static_reviewer`는 단독 0이나 DEC-041 범위 대조를 맡아 유지. 나머지는 `COMPOUND.md`에 평가자 이름이 없어 판정 불가, 유지. 끈 상태 시험은 하지 않았다. 표는 아래 T04 시점 그대로

## 구조 이슈

(2026-12-09 · T01 passed 뒤. 코드를 고쳐야 하는 것이라 cleaner가 고치지 않았다. planner가 task로 만들어 generator가 고친다)

- **중복: 화면의 Tailwind 클래스 묶음.** 공용 컴포넌트를 둘 위치가 정해지지 않은 채(`ARCHITECTURE.md:166`) 같거나 한두 클래스만 다른 묶음이 여러 파일에 있다
  - 화면 틀: `app/login/page.tsx:10`, `app/welcome/page.tsx:10`
  - 작은 머리말: `app/account-panel.tsx:22`, `app/login/page.tsx:12`, `app/login/test-login-form.tsx:13`, `app/welcome/page.tsx:12`
  - 주 버튼: `app/login/page.tsx:19`, `app/nickname-form.tsx:39`
  - 작은 버튼: `app/account-panel.tsx:10`, `app/login/test-login-form.tsx:29`, `app/nickname-form.tsx:45`
  - 카드: `app/account-panel.tsx:9`, `app/login/page.tsx:28`, `app/login/test-login-form.tsx:12`
  - 오류 문구: `app/login/test-login-form.tsx:25`, `app/nickname-form.tsx:31`
- **중복: 테스트 준비 코드.** `lib/account.test.ts:8-16`과 `lib/account.edge.test.ts:8-16`이 같다(`.env.local` 읽기와 `client()`)
- **중복: 타입.** `type Env`가 `lib/stack.ts:10`과 `lib/test-login.ts:1`에 따로 있다
- **쓰이는 곳을 찾지 못한 코드: Geist 글꼴.** `app/layout.tsx:2`, `app/layout.tsx:5-13`, `app/layout.tsx:24`가 Geist 글꼴을 불러오고 `app/globals.css:3-6`이 `--font-sans`·`--font-mono`에 잇지만, `body`가 시스템 글꼴 묶음을 직접 지정하고(`app/globals.css:31`) `font-sans`·`font-mono` 클래스를 쓰는 곳이 없다. 브라우저의 계산 값은 확인하지 않았다
- **다른 파일에서 import하지 않는 export.** `lib/account.ts:3`의 `Account`, `lib/guest.ts:6`의 `Guest`. 둘 다 export된 함수의 반환 타입이다
- **문서: `ARCHITECTURE.md:61`.** `task-loop.js`의 설명이 `generator → evaluator 3종 → compound → verifier`로 남아 있다. 실제 workflow는 planner부터 cleaner까지 9단계다(같은 문서 4장에는 맞게 적혀 있다)
- 해당 없음: `ARCHITECTURE.md`와 다른 위치에 있는 파일, 지나치게 커진 파일(구현 파일 최대 70줄 `app/actions.ts`, 테스트 파일 최대 157줄 `app/actions.edge.test.ts`), 빈 폴더

## Harness benchmark

(2026-12-10 · T04 passed 뒤. `passed` task는 T01~T04, 최근 3개는 T02·T03·T04. 삭제한 harness 없음)

근거 자료: `COMPOUND.md`의 ERROR 줄. 평가자 이름이 적힌 건 static_reviewer·unit_tester·e2e_tester뿐이라 나머지 장치는 단독 발견을 셀 수 없고 끈 상태 시험도 하지 않았다.

| 장치 | 단독 발견 | 공동 발견 | 늘린 loop | 판정 | 근거 |
|---|---|---|---|---|---|
| `static_reviewer` | 0 | 4 | 1 이상 | 유지 | 단독 0이나 공동 발견이 있고(공통 body 글꼴, 방 구성, 주인 보태기 버튼, 시안 차이) 금액 비공개·서버 재검사 규칙 대조를 맡는다. 끈 상태 확인 안 함, 애매하면 유지 |
| `unit_tester` | 2 | 3 | 1 | 유지 | 가입 한도 실패, 빈 쿼리 송금 링크(`x?`)를 단독으로 찾음 |
| `e2e_tester` | 2 | 4 | 1 | 유지 | `/welcome` 버튼 고정, give 화면 시안 차이 단독 발견 |
| `compound` | - | - | - | 유지 | 기록 장치. 이름이 ERROR 줄에 없어 시험 불가 |
| `progress_tracker` | - | - | - | 유지 | 동일 |
| `planner` | - | - | - | 유지 | 동일 |
| `scripts/verify.mjs` | - | - | - | 유지 | 모든 `verification`이 사용 |
| `init.sh` | - | - | - | 유지 | 세션 시작 루틴(CLAUDE.md). 끈 상태 시험 안 함 |

### 2026-12-10 · T05 aborted 뒤

- immediate cleanup은 하지 않았다(aborted라 다음 loop의 증거로 `test-results/` 등을 남긴다). 지운 것 없음
- 확인 필요: `test-results/e2e-review/`(e2e_tester 스크린샷), git이 추적하지 않는 `supabase/dev/`(개발 DB 전용 SQL, 지우지 않음)
- 지우지 못한 것: Supabase의 `@wishwe.test` 테스트 계정(서비스 키 없음)

### 2026-12-10 · T06 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷), `.playwright-mcp/`(콘솔 로그). Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`, git이 추적하는 `supabase/dev/`
- 지우지 못한 것: Supabase의 `@wishwe.test` 테스트 계정과 e2e_tester가 만든 위시·보태기·친구 관계(서비스 키 없음). 임시 스크립트는 scratchpad(`flow.mjs`)에 있고 프로젝트 밖이라 건드리지 않았다
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`가 T06 파일(`friends/`, `feed/`, `friend.ts`·`friends.ts`·`feed.ts`, `0009_friends_feed.sql`, `friends.spec.ts`)을 반영한다. 지운 파일 없음. 새 구조 이슈 없음(`lib/feed.ts` 107줄, `feed-list.tsx` 50줄). 앞의 구조 이슈 목록은 다시 확인하지 않았다
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task(T04·T05·T06)에서 `static_reviewer`는 이번에도 단독 발견 0이나 금액·봉인 규칙 대조를 맡고 끈 상태 확인을 하지 않아 유지. 나머지 장치는 `COMPOUND.md`에 평가자 이름이 없어 판정 불가, 유지. 표는 위 T04 시점 그대로(`unit_tester`·`e2e_tester`는 T06에서도 새 발견: 쪽 경계 추정, 친구 방 버튼·묶음 얼굴 등)

### 2026-12-10 · T10 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷과 `npm run check`가 만든 결과), `.playwright-mcp/`(콘솔 로그·스냅샷). Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 `@wishwe.test` 테스트 계정과 e2e_tester가 만든 위시(서비스 키 없음)
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`의 `pay-link.ts` 줄에 `pay-link.unit-extra.test.ts`가 빠져 있어 추가했다(문서만 수정, 코드 삭제 없음). 새 구조 이슈 없음. 앞의 구조 이슈 목록은 다시 확인하지 않았다
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task는 T05·T06·T10. `COMPOUND.md`의 ERROR 줄에 평가자 이름이 적힌 항목이 드물어 `compound`·`progress_tracker`·`planner`·스크립트는 단독 발견을 셀 수 없고 끈 상태 시험도 하지 않아 유지. T10에서 `e2e_tester`가 가림 MAJOR를 단독으로 찾았고(loop 1 -> 2 추가), `static_reviewer`·`unit_tester`는 단독 발견 0이나 유지(애매하면 유지). 표는 위 T04 시점 그대로

### 2026-12-10 · T11 passed 뒤

immediate cleanup

- 지운 것: `test-results/`(e2e_tester 스크린샷과 `npm run check` 결과), `.playwright-mcp/`. Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 `@wishwe.test` 테스트 계정과 e2e_tester가 만든 위시·리액션(서비스 키 없음)
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`에 `0012_react_block_check.sql` 추가(문서만 수정, 코드 삭제 없음). 새 구조 이슈 없음(이번 변경은 SQL 1개)
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task는 T07·T10·T11. T11은 세 평가자가 모두 PASS·신규 결함 0이라 단독 발견이 없다. `static_reviewer`·`unit_tester`는 T07·T10에서 단독 발견이 있고, `e2e_tester`도 T10·T07에서 있어 유지. 나머지는 `COMPOUND.md`에 평가자 이름이 없어 판정 불가, 끈 상태 시험은 하지 않았다. 표는 위 T04 시점 그대로

### 2026-12-10 · T08 passed 뒤

immediate cleanup

- 지운 것: `test-results/`, `.playwright-mcp/`. Feature list·build·test가 모두 체크된 뒤에 지웠다
- 남긴 것: `.env.local`, `node_modules/`, `.next/`, `.claude/settings.local.json`, `supabase/.temp/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- 지우지 못한 것: Supabase의 `@wishwe.test` 계정(e2e-t08-manual, e2e-t08-owner 등)과 e2e_tester가 만든 위시·보태기(서비스 키 없음)
- 확인 필요: 없음

periodic cleanup

- 구조: `ARCHITECTURE.md`가 T08 파일(`season.ts`, 0013, room.tsx)을 이미 반영한다. 지운 파일 없음, 새 구조 이슈 없음(`season.ts` 30줄)
- harness benchmark: 삭제 없음, 커밋 없음. 최근 3개 task는 T07·T11·T08. T08은 e2e_tester가 발견 0, unit_tester가 낮음 1건(hat_09 단언 조건부), static_reviewer가 MINOR 4건이라 새로 단독 0이 확정된 장치가 없다. 나머지는 `COMPOUND.md`에 평가자 이름이 없어 판정 불가, 끈 상태 시험은 하지 않았다. 표는 위 T04 시점 그대로
