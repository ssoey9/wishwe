# COMPOUND — 위시위

evaluator(static_reviewer, unit_tester, e2e_tester)가 찾은 문제와 그 원인, 해결 방법을 쌓는 기록이다. `compound` 에이전트가 쓰고, generator는 task를 시작하기 전에 읽는다. 새 항목은 맨 아래에 붙인다.

항목 형식 (다섯 줄, 항목 사이는 빈 줄):

```
task# : 작업한 task 번호
function# : 작업한 기능 번호 (FR)
ERROR : 어떤 문제가 발생했는가
WHY : 왜 이런 문제가 발생했는가
FIX : 어떻게 이 문제를 해결했는가
```

## 기록

task# : T01
function# : 공통
ERROR : `/login`의 body 글꼴이 `Arial, Helvetica, sans-serif`이고(기대: DESIGN 4장의 시스템 글꼴 묶음), 색 구성표를 dark로 바꾸면 body 바탕이 `rgb(10,10,10)`이 되어 `/`가 검은 바탕으로 나온다(기대: 다크 규칙 없음). static_reviewer와 e2e_tester가 찾았다.
WHY : `app/globals.css`에 색 토큰만 더하고 뼈대의 `:root` 변수, `prefers-color-scheme: dark` 블록, `body` 규칙을 그대로 뒀다. 새 화면은 `main`에만 `bg-page text-ink`를 줘서 375~430px에서는 가려졌고, 다크 설정이나 body 계산 값을 보는 확인이 generator 단계에 없었다.
FIX : `app/globals.css`에서 뼈대의 `:root` 변수(`--background`·`--foreground`)와 `prefers-color-scheme: dark` 블록을 지우고, `body`를 `page` 바탕·`ink` 글자·DESIGN 4장의 시스템 글꼴 묶음으로 바꿨다. 화면을 만드는 task는 시작할 때 `globals.css`의 뼈대 규칙이 DESIGN 3·4장과 맞는지부터 본다.

task# : T01
function# : FR-01
ERROR : `/welcome`(430x932)의 주 버튼 "내 방 만들기"가 화면 아래에 고정되지 않고 입력 바로 아래(위에서 250px)에 `position: static`으로 놓였다(기대: 주 행동 버튼은 화면 아래 고정). e2e_tester가 찾았다.
WHY : `app/nickname-form.tsx`가 가입(주 버튼)과 게스트 진입(작은 버튼)에 같은 폼 배치를 쓰면서 버튼을 입력 밑 흐름에 두었다. 시안이 없는 화면이라 색·버튼 모양만 맞췄고 DESIGN 2장의 배치 규칙("주 행동 버튼은 화면 아래에 고정한다")은 대조하지 않았다.
FIX : `app/nickname-form.tsx`에서 `primary`일 때 버튼을 `fixed inset-x-0 bottom-0`(폭 430px, 좌우 20px) 상자에 넣어 화면 아래에 고정했다. 게스트 진입의 작은 버튼은 그대로다. `e2e/account.spec.ts`의 "FR-01 주 버튼 '내 방 만들기'는 화면 아래에 고정된다"가 버튼 아래 여백이 24px 이하인지 본다.

task# : T01
function# : FR-01
ERROR : "실서비스 빌드에서는 테스트 로그인이 보이지 않는다"를 보는 자동 테스트가 판단 함수(`isTestLoginEnabled`) 유닛 테스트뿐이고, `/login`에 폼이 안 그려지는 것과 `testLogin` 액션이 거절하는 것은 테스트가 없다. static_reviewer와 unit_tester가 찾았다(수동 확인으로는 올바르게 숨겨진다).
WHY : `playwright.config.ts`의 webServer가 항상 `ENABLE_TEST_LOGIN=true`로 뜨기 때문에 E2E로는 꺼진 상태를 볼 수 없다. DEC-002 Impact의 "실서비스에서 꺼져 있는지 확인하는 테스트가 필요하다"를 함수 테스트로 충족했다고 보았다.
FIX : 테스트 두 가지를 더했다. (1) `playwright.config.ts`의 webServer를 둘로 늘려 3001번에 `ENABLE_TEST_LOGIN` 없는 서버를 띄우고, `e2e/account.spec.ts`가 그 `/login`에 테스트 로그인 폼·입력·버튼이 없는지 본다. (2) `app/actions.test.ts`가 값 없는 실서비스 빌드와 `VERCEL_ENV=production`에서 `testLogin`이 Supabase 클라이언트를 만들지 않고 거절하는지 본다(`vitest.config.mts`에 `@/` 별칭 추가).

task# : T02
function# : 공통
ERROR : `npm test`가 연달아 돌 때 `lib/account.test.ts`, `lib/account.edge.test.ts`(FR-01)와 `lib/room*.test.ts`의 가입 Integration 테스트 4개가 `AuthApiError: over_request_rate_limit`으로 실패했다(unit_tester). generator는 같은 137개가 모두 통과했다고 보고해 실행마다 결과가 다르다.
WHY : Integration 테스트가 매번 실제 Supabase 프로젝트에 가입하고, 한도에 걸렸을 때 재시도나 건너뛰기가 없다. 파일이 늘수록 가입 횟수가 늘어나는 구조인데 generator 단계에서는 한 번만 돌려 보고 넘어갔다. 한도 초과가 원인이라는 것은 unit_tester의 추정이고 한도가 풀린 뒤 재실행은 확인하지 못했다.
FIX : `lib/supabase/testing.ts`의 `signUpRetry`가 한도 오류일 때만 5·10·20·40초 간격(총 75초)으로 재시도한다(파일에서 확인). loop 3의 `npm test` 137개가 모두 통과했다. 한도가 길게 풀리지 않으면 다시 실패할 수 있어 다음 task에서 가입 테스트를 늘릴 때 주의한다.

task# : T02
function# : 공통
ERROR : `app/actions.ts`의 `signInWithProvider`에 `origin` 헤더가 없을 때 `x-forwarded-proto`/`host`로 redirectTo를 만드는 분기를 넣었는데, `host`도 없으면 `http://null`이 되고 이 분기를 확인하는 테스트가 없다. static_reviewer와 unit_tester가 찾았다(둘 다 MINOR와 낮음).
WHY : T01에서 미룬 MINOR를 T02 중에 함께 처리했다. T02 behavior 밖의 변경이라 task 기준에 테스트가 따라붙지 않았고, 새 분기는 테스트 하나라는 규칙이 적용되지 않았다.
FIX : `app/actions.ts`의 `signInWithProvider`를 원래대로 `(await headers()).get("origin")` 한 줄로 되돌렸다(분기 삭제를 파일에서 확인). 다른 task에서 미룬 MINOR는 해당 task에서 처리하고 T02 범위에 섞지 않는다.

task# : T02
function# : 공통
ERROR : `app/init/page.tsx`가 `bg-black text-white`(Tailwind 기본 색)를 써서 색을 토큰으로만 쓴다는 규칙에 어긋났다. 고치자 `e2e/init.spec.ts`의 기대 색 `rgb(0, 0, 0)`이 실패했다(playwright 17 passed, 1 failed). static_reviewer 지적과 generator 실행에서 나왔다.
WHY : 뼈대 페이지의 색을 T02에서 손대면서 그 색을 하드코딩으로 확인하는 기존 E2E 기대값을 같이 찾아보지 않았다. 색을 바꾸는 변경이 테스트의 기대 색에 닿는지 grep하는 단계가 없었다.
FIX : `app/init/page.tsx`를 `bg-ink text-surface`로 바꾸고 `e2e/init.spec.ts`의 기대 색을 토큰 값 `rgb(30, 29, 27)`로 고쳤다(두 파일에서 확인). 이후 playwright 18 passed(e2e_tester).

task# : T02
function# : 공통
ERROR : `/room/<userId>`(링크가 있는 사람이 보는 친구 방)에 나무·우편함·방명록 자리 표시가 함께 놓이고 깜고가 홈과 같은 크기다(기대: DESIGN 7장·want2대로 깜고만 크게). static_reviewer와 e2e_tester가 MINOR로 찾았다.
WHY : 친구 방이 홈과 같은 `Room` 컴포넌트를 소품 구분 없이 재사용했다. 홈 전용 소품(나무·우편함·방명록)을 빼는 옵션이 없었고, 방문자 화면에 없어야 할 것을 보는 e2e 확인도 없었다.
FIX : `app/_components/room.tsx`에 `solo` prop을 더해 `solo`일 때 세 소품을 그리지 않고 깜고를 `large`로 키웠다. `app/room/[userId]/page.tsx`가 `solo`를 넘기고(파일에서 확인), `e2e/room.spec.ts`가 세 소품이 없음을 본다. 방 아래가 바닥색으로만 채워지는 점은 T03에서 정리한다.

task# : T04
function# : FR-12
ERROR : `parsePayLink("https://qr.kakaopay.com/x?")`가 null이 아니라 `"https://qr.kakaopay.com/x?"`를 그대로 돌려준다(unit_tester의 `lib/give.edge.test.ts` 1개 실패). 쿼리 없음 규칙을 어기는 입력이 통과한다.
WHY : `lib/pay-link.ts`가 `!url.search`로 쿼리를 검사하는데, 빈 쿼리 `?`는 `url.search`가 `""`라서 쿼리가 없는 것으로 읽힌다. 입력 문자열을 보는 사례가 generator 테스트에 없었다. DB 정규식(`0004_gives.sql` 62행)은 `?`를 거절하므로 서버 재검사에서는 막히고, 클라이언트 쪽 검사만 느슨하다.
FIX : `lib/pay-link.ts`가 입력 문자열에 `?`가 있으면 거절하도록 바꿨고, `lib/give.edge.test.ts`의 실패 테스트가 통과한다(loop 2).

task# : T04
function# : FR-12
ERROR : `/w/[id]/give`가 DESIGN 7장·want4 가운데 시안과 다르다(시트 형태, 남은 금액 안내, 돈을 보관하지 않는다는 안내 상자, "카카오페이로 N원 보내기" 주 버튼, "직접" 칩 없음). `/wish/new`는 송금 링크 칸이 공개일 앞에 있어 DESIGN 7장 순서(공개일 → 송금 링크)와 다르다. e2e_tester가 MINOR로 찾았다.
WHY : generator가 behavior(금액·링크 검사)를 만족시키는 데 집중하고 화면은 색 토큰과 버튼 규칙만 맞췄다. 시안 이미지와 DESIGN 7장의 항목 순서를 대조하는 단계가 없었다. 남은 금액 안내는 DEC-032(남은 금액 비공개)와 충돌해 의도적으로 뺐을 수 있으나 시안 대조 결과는 DEC에 적히지 않았다.
FIX : `app/wish/new/wish-form.tsx`에서 송금 링크 칸을 공개일 뒤로 옮겼다. give 화면의 시안 차이는 고치지 않고 DECISION.md DEC-033에 의도를 적어 사용자 확인을 기다린다(남은 금액 안내는 DEC-032, 토스 선택은 DEC-030과 충돌). 시트형 화면은 별도 task가 필요하다.

task# : T04
function# : FR-12
ERROR : 주인에게도 `/w/[id]`에 "보태기" 주 버튼이 보이고, 눌러도 `/give`에서 "내 위시에는 보탤 수 없어요"만 나온다. static_reviewer와 e2e_tester가 MINOR로 찾았다.
WHY : `app/w/[id]/page.tsx`가 방문자·주인 구분 없이 보태기 링크를 그리고, 주인 거절은 서버(`give()`)와 `/give` 화면에만 두었다. DESIGN 5장 버튼 규칙에 맞는지 SPEC 문장으로 확인하지 못해 behavior 밖으로 남았다.
FIX : `app/w/[id]/page.tsx`가 `give?.isOwner`일 때 보태기 버튼을 숨긴다(59행 확인). 주인용 E2E는 없어 코드 읽기와 e2e_tester 수동 확인으로만 검증됐다.

task# : T05
function# : FR-16, FR-17
ERROR : `0005_letters_gift.sql`의 `dev_reveal_today`가 운영 DB에 있어, `@wishwe.test` 이메일 계정은 자기 위시의 공개일을 오늘로 당겨 편지 봉인과 선물 상자를 일찍 풀 수 있다. static_reviewer(MAJOR)와 unit_tester, e2e_tester가 모두 언급했다. 이메일 가입이 실제로 열려 있는지는 확인되지 않았다.
WHY : 시각 판단을 DB `now()`에만 두자 테스트가 공개일 이후를 만들 길이 없어졌고, 시계를 바꾸는 대신 데이터를 바꾸는 우회 함수를 마이그레이션에 넣었다. 그 결과 FR-17의 "시계를 공개일로 맞추면"도 시계가 아니라 이 함수로 확인된다. DEC-034로 밝혔지만 Status가 확인 대기라 승인 전에 구현이 진행됐다.
FIX : `0008_dev_reveal_guard.sql`이 `dev_flags`(RLS만 켠 표)에 reveal 줄이 있을 때만 함수가 동작하게 막고, loop 3에서 파일의 reveal insert를 지웠다(파일에서 확인). 개발 DB에서는 `supabase/dev/enable_dev_reveal.sql`을 SQL 편집기로 한 번 실행한다(migrations 밖이라 push되지 않는다). 이미 적용된 0008을 고친 것이라 DEC-038(확인 대기)에 이유를 적었고, 운영 DB에서 거절되는지는 운영 DB가 없어 확인하지 못했다. DEC-036 문구는 DEC-038과 어긋난 채 남아 있다.

task# : T05
function# : FR-16
ERROR : `write_letter`에 `p_props=['zzz']`(목록에 없는 소품)나 `['star','star']`(중복)를 넘겨도 거절되지 않고 저장된다(기대: 거절). unit_tester의 `lib/letters.edge.test.ts:32` 1개 실패. 같은 테스트의 공백 본문 단언은 앞 단언에서 먼저 실패해 아직 확인되지 않았다.
WHY : `0005_letters_gift.sql:103`이 소품 개수(3개 이하)만 검사하고 종류·중복은 클라이언트 `validateLetter`에만 있다. 서버 재검사 원칙을 개수 한 항목으로 충족했다고 보았고, generator 테스트에는 잘못된 소품 사례가 없었다. T04의 `parsePayLink`처럼 클라이언트만 엄격하고 서버가 느슨한 같은 종류의 문제다.
FIX : 새 `supabase/migrations/0007_letter_props_check.sql`이 `write_letter`를 다시 정의해 목록(star, heart, snowman, ribbon, flower, moon) 밖 값·null·중복을 거절한다. 0005는 그대로 두었고 `lib/letters.edge.test.ts`가 loop 2에서 통과했다.

task# : T05
function# : FR-17
ERROR : 홈 `/`, `/w/[id]`, `/mailbox` 어디에도 `/w/[id]/open`으로 가는 링크가 없어 공개일이 돼도 URL을 직접 쳐야 선물 상자에 간다. generator는 "홈에 '선물 상자' 링크를 더했다"고 보고했다. e2e_tester가 MAJOR로 찾았다.
WHY : 보고와 코드가 달랐다. `app` 안에서 `/open`은 서버 액션의 redirect와 페이지 자체에만 나온다(grep으로 확인). 자동 E2E는 `/open`을 URL로 바로 열어 진입 경로가 없다는 사실이 가려졌다.
FIX : `app/mailbox/page.tsx:70`에 공개된 위시마다 `/w/[id]/open` 링크를 넣었고, `e2e/letter.spec.ts`가 우편함에서 링크를 눌러 이동하는지 확인한다. e2e_tester가 loop 2에서 해소를 확인했다. 홈·위시 화면에는 링크가 없다.

task# : T05
function# : FR-16, FR-17
ERROR : `/mailbox`, `/w/[id]/letter`, `/w/[id]/open`이 DESIGN 7장·시안(want5, want3)과 다르다. 우편함은 방과 편지지 미리보기 없이 흰 카드 목록뿐이고, 편지 쓰기는 편지지 썸네일과 소품 그림 칸이 없으며, 선물 화면은 아이템 그림·큰 제목·"깜고에게 씌워주기"가 없다. e2e_tester가 불일치로 판정했다.
WHY : behavior(검사·봉인·변환)를 맞추는 데 집중하고 화면은 기존 `ui` 토큰만 재사용했다. T04의 give 화면과 같은 이유로, 시안 대조가 generator 단계에 없었고 의도적 생략도 DEC에 적히지 않았다.
FIX : 코드는 고치지 않았다. 사용자가 2026-12-10에 DEC-038을 승인해, 편지지·소품·아이템 그림 에셋이 올 때까지 시안 수준 화면을 후속 task로 미루고 T05는 behavior(검사·봉인·변환)에 한정했다(DECISION.md에서 Status 승인 확인). `/mailbox`·`/w/[id]/letter`·`/w/[id]/open`은 아직 시안(want5, want3)과 다르며, 후속 task가 만들어져야 닫힌다.

task# : T10
function# : FR-12
ERROR : 375x667의 `/wish/new`에서 송금 링크에 16자 코드를 넣고 맨 아래까지 스크롤하면, 고정된 주 버튼 '위시 등록하기'(y 593~647)가 안내와 경고 문구(y 627~667)를 가린다. elementFromPoint가 버튼 DIV를 돌려준다. e2e_tester가 MAJOR로 찾았다.
WHY : 새 문구 두 줄(안내·경고)을 폼 맨 끝에 더했는데, `wish-form.tsx:41`의 `pb-28`이 그 높이를 넣고도 고정 버튼 위로 스크롤될 만큼 충분한지 보지 않았다. 자동 E2E는 DOM 가시성(toBeVisible)만 봐서 가림을 잡지 못했다. 정확한 여백 부족 원인(pb-28과 버튼 높이)은 확인하지 못했다.
FIX : 해결 — wish-form.tsx 맨 아래 여백 pb-28을 pb-40으로 늘리고, e2e/wish.spec.ts FR-12에 375x667 맨 아래 스크롤 후 경고·안내가 버튼 위에 있는지 bounding box로 검사를 추가했다.

task# : T07
function# : FR-29
ERROR : 편지 본문 "시\n발", "씨\t발"처럼 금지어 사이에 줄바꿈·탭을 넣으면 거절되지 않고 저장된다(기대: 거절). unit_tester의 `lib/guestbook.edge.test.ts:57` 실패.
WHY : `has_banned_word`(`0010_guestbook_reactions.sql:18`)가 `replace(..., ' ', '')`로 공백 한 종류만 지운다. generator 테스트는 공백 우회만 넣었고, 여러 줄로 입력하는 편지의 줄바꿈 사례가 없었다.
FIX : 새 `supabase/migrations/0011_guestbook_fixes.sql:9`가 `regexp_replace(..., '\s', '', 'g')`로 모든 공백을 지운 뒤 금지어를 찾는다(파일에서 확인). loop 2에서 `lib/guestbook.edge.test.ts`가 통과했다.

task# : T07
function# : FR-22
ERROR : 이모지 21개(코드포인트 21자, UTF-16 길이 42) 한마디가 `validateGuestbook`에서 거절된다(기대: 40자 이내라 통과). unit_tester의 `lib/guestbook.edge.test.ts:36` 실패.
WHY : `lib/guestbook.ts:16`은 `body.length`(UTF-16)로 세고 DB는 `char_length`(코드포인트)로 센다. 같은 규칙을 두 곳에 구현하며 글자 수 단위를 맞추지 않았고, 이모지 사례가 generator 테스트에 없었다.
FIX : `lib/guestbook.ts:16`을 `Array.from(body).length`로 바꿔 DB `char_length`(코드포인트)와 맞췄다(파일에서 확인). 이모지 21개 테스트가 loop 2에서 통과했다.

task# : T07
function# : FR-30
ERROR : 방명록 하루 5개를 (방 주인, 작성자) 쌍마다 세어 한 계정이 여러 방에 하루 5개씩 쓸 수 있다. 계정 전체 한도로도 읽히는 SPEC과 어긋날 수 있다. static_reviewer와 unit_tester가 찾았다(확인 필요). 하루 경계(KST)를 시계 주입 순수 함수 없이 DB `now()`로만 계산해 경계 단위 테스트도 없다(unit_tester).
WHY : SPEC FR-30의 "같은 계정 … 하루 5개"를 방 단위로 읽은 근거가 DEC-042에 없고(DEC-042는 "계정 기준"만 적음), 시계 주입 원칙(CLAUDE.md)을 DB 함수에 적용하는 방법을 정하지 않았다.
FIX : 부분 해결 — `0011_guestbook_fixes.sql:31-35`가 하루 5개를 작성 계정 전체로, Asia/Seoul 날짜 기준으로 센다(파일에서 확인). 이유는 DEC-045(확인 대기)에 있다. 시계를 주입할 수 없어 자정 경계 단위 테스트는 여전히 없고, 사용자가 DEC-045를 승인할 때까지 열려 있다.

task# : T07
function# : 공통
ERROR : `tasks/07-guestbook-reaction-card.md`의 behavior·verification에 FR-24(달성 카드)와 `npx playwright test -g "FR-24"`가 남아 있어, DEC-041로 FR-24를 뺀 뒤에는 verification이 통과할 수 없다. 세 evaluator가 모두 짚었다.
WHY : 사용자가 DEC-041(3)으로 범위를 줄였지만 task 파일은 같이 고쳐지지 않았다. generator는 task 파일을 고칠 권한이 없어 `state`만 바꿨다.
FIX : `tasks/07-guestbook-reaction-card.md:4-5`가 FR-24를 뺀 behavior와 `-g "FR-(22|23|29)"` verification으로 바뀌었다(파일에서 확인). static_reviewer가 loop 1에서 DEC-041 범위 안의 변경으로 확인했다.

task# : T12
function# : FR-27
ERROR : 봄(KST 3.20~6.30)에 실제로 보탠 계정이 hat_09를 얻는 흐름을 끝에서 끝까지 확인하지 못했다. 세 evaluator가 모두 미실행으로 적었다(경계는 `is_spring_kst` rpc 테스트 4개 시각과 14일 대조로만 확인).
WHY : 현재 DB 시각이 12월이고 `gives.created_at`을 클라이언트가 정할 수 없다. 시각을 주입하는 우회는 운영에 남기지 않는다는 규칙(DEC-034·038류)과 부딪혀 자동 확인 수단을 만들지 못했다.
FIX : 미해결. 날짜 판단을 시각 인자를 받는 `is_spring_kst(timestamptz)`로 나눠(0014) 경계만 함수 수준으로 확인했다. 봄이 되면 수동으로 한 번 확인해야 하고, DEC-049는 확인 대기다. loop 1(사용자의 시즌 일반화 요청)에서 0015가 `is_spring_kst`를 `season_of`·`gave_in_season`·`hat_seasons`로 바꿨고, 경계 확인은 4시즌과 2028년 366일 대조로 넓어졌다. 겨울로 같은 경로만 확인했고 봄 끝에서 끝은 여전히 미실행이다.

task# : T12
function# : 공통
ERROR : 가입하는 테스트가 서비스 지연으로 실패했다. generator는 `npm test`의 `lib/account.test.ts` FR-01 닉네임 테스트가 30초 시간 초과였다고 보고했고, e2e_tester는 첫 `npx playwright test`에서 `signUp`을 쓰는 7개가 실패하고 14개가 실행되지 않았다고 보고했다. 재실행하면 모두 통과했다.
WHY : Integration·E2E가 실제 Supabase에 매번 가입하는 구조다(T02와 같은 원인). `signUpRetry`는 한도 오류만 재시도하므로 지연으로 인한 시간 초과는 걸러 주지 않고, 테스트 시간 제한도 30초로 고정이다. 지연 원인은 확인하지 못했다.
FIX : 부분 해결. `vitest.config.mts`에 `testTimeout: 60_000`을 넣고 `lib/account.edge.test.ts`의 개별 30초 3곳을 60초로 올렸다(파일에서 확인, 4곳이 60_000). loop 2 `npm test` 267개 통과. 지연 원인은 여전히 모르고 generator는 올리기 전 실행에서 1건이 또 실패했다고 보고했다. Playwright 쪽 가입은 손대지 않았다.

task# : T12
function# : FR-27
ERROR : task 문장의 경계 시각 UTC 03-18T14:59:59Z/15:00:00Z가 KST 3.19 0시이고 3.20이 아니다. generator와 unit_tester가 각각 찾았다.
WHY : planner가 KST 3.20 0시를 UTC로 바꿀 때 날짜를 하루 앞으로 잘못 잡았다(KST는 UTC+9라 3.20 0시는 UTC 3.19 15:00). 같은 task 안에서 문장끼리도 어긋났고, 경계 시각 변환을 확인하는 단계가 planner에 없었다.
FIX : task 파일은 고치지 않았다. generator가 UTC 03-19T14:59:59Z/15:00:00Z를 테스트에 썼고 경계 테스트가 통과한다. 이후 task에서 KST 경계를 UTC로 쓸 때는 -9시간을 직접 계산해 확인한다.

task# : T12
function# : FR-16
ERROR : `lib/letters.edge.test.ts:89`가 `not.toMatch(/amount|1000|2000/)`로 응답 JSON 전체를 검사해, uuid나 시각에 "1000"이 우연히 들어 있으면 실패했다. generator가 npm test 반복 실행 중 찾았다.
WHY : 금액이 없음을 보려고 숫자 문자열 자체를 JSON 전체에서 찾았다. 임의 uuid·시각 값이 섞이는 응답에는 값만 보는 정규식이 맞지 않는데, 이 확인이 간헐 실패로만 드러나 한 번 돌린 evaluator 실행에서는 안 걸렸다.
FIX : `lib/letters.edge.test.ts:89`를 `/amount|:\s*"?(1000|2000)\b/`로 좁혔다(파일에서 확인). `amount` 키와 `:"1000"` 같은 값 형태는 여전히 잡는다. loop 2 `npm test` 267개 통과.

task# : T12
function# : FR-27
ERROR : `lib/hat-unlock.edge.test.ts:31-38, 63-72`의 보태기 확인이 낯선 계정으로 하고 `if (gives >= 1)`·`if (gaveNow === false) return;`로 넘어가, 보태기가 거절되면 단언 없이 통과한다(MINOR). static_reviewer와 unit_tester가 각각 찾았다.
WHY : 방 공개 범위가 friends인 방에 친구 아닌 계정이 보태서 거절될 수 있는데, 거절을 건너뛰는 가드로 처리해 "보태기가 실제로 성사됐다"는 전제를 테스트가 확인하지 않는다. 겨울 확인이 빈 통과일 수 있어 generator 단계에서 안 걸린다.
FIX : unit_tester가 `lib/season-hats.edge.test.ts`에 link 공개 방에서 실제로 보태고 네 시즌의 gave_in_season을 확인하는 테스트를 더했다(리뷰 기준, 파일은 읽지 않았다). `hat-unlock.edge.test.ts`의 가드는 그대로 남았다(파일에서 확인).

task# : T13
function# : 공통
ERROR : unit_tester의 전체 `npm test` 1회차에서 8개 파일 11개가 실패했다(account, account.edge, gives, room, letters.edge는 30초 "statement timeout", guestbook·guestbook.edge·hat-unlock·room.edge·season-hats.edge와 gauge.test.ts beforeAll은 "User already registered"). gauge·account·gives·room은 단독으로 통과했지만 나머지 6개 파일은 단독 재실행도 전체 재실행도 하지 않았고, generator의 "279개 통과"는 재현되지 않았다.
WHY : 원인 미확인. T02·T12와 같은 종류(실제 Supabase에 병렬로 가입하는 구조)로 보이나, 제한 시간이 이미 60초인데 "statement timeout"이 났고 "User already registered"가 왜 나는지(시간 초과한 가입이 실제로는 성공한 뒤 재시도했을 가능성)는 확인하지 못했다. 이 실패들이 T13 변경과 무관하다는 것도 단독 실행 3~4개로만 본 것이다.
FIX : 코드 변경 없음(`lib/supabase/testing.ts`, `vitest.config.mts` 그대로). loop 2에서 generator와 unit_tester가 각각 전체 `npm test`를 다시 돌려 49개 파일 281개가 모두 통과했고 timeout·"User already registered"는 재현되지 않았다. 일시적 원격 부하로 보이나 원인은 확정하지 못했으므로, 다시 나면 병렬 가입 수를 줄이거나 시간 초과 뒤 "already registered"를 성공으로 다루는 방안을 정한다.

task# : T13
function# : FR-08
ERROR : generator의 첫 `npx playwright test`가 실패했다(코드 변경 뒤 `npm run build` 없이 돌렸을 때). 보고에서만 확인했고 실패한 테스트 이름은 받지 못했다.
WHY : Playwright가 `.next` 빌드 결과를 서버로 쓰므로 소스를 고쳐도 빌드 전에는 옛 화면이 뜬다. 이 사실이 generator 안내에 없어 `make check` 순서(build 다음 playwright)를 단독 E2E 실행에 적용하지 않았다.
FIX : generator가 build 뒤 다시 돌려 34개 통과했다(e2e_tester도 34개 통과 확인). 코드 변경은 없다. 코드를 고친 뒤 단독 `npx playwright test`를 돌릴 때는 먼저 `npm run build`를 한다.
