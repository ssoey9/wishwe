# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

위시위(WISHWE, 캐릭터 깜고): 친구들이 위시를 함께 채워 가는 캐릭터 SNS. Next.js 16 + Supabase, 모바일 PWA.

## 세션 루틴

- **시작할 때 (clock in):** `bash init.sh`를 돌린다. ① `PROGRESS.md`로 현재 상태를 확인하고 ② `DECISION.md`로 중요한 결정을 확인하고 ③ `make check`로 저장소가 일관된 상태인지 확인한 뒤(여기까지 `init.sh`가 한다) ④ `PROGRESS.md`의 "다음 step"부터 이어서 한다.
- **끝내기 전에 (clock out):** ① `PROGRESS.md`를 갱신하고(`progress_tracker`) ② `make check`로 일관된 상태인지 확인하고 ③ 끝난 작업을 모두 커밋한다.

## 문서

- `ARCHITECTURE.md` — 폴더 구조, 문서 위치, 에이전트별 역할과 수정 권한. 파일을 찾을 때 읽는다
- `SPEC.md`(구현 기준, FR의 "확인" 문장이 곧 테스트) · `PRD.md`(배경) · `DESIGN.md`(화면) · `DECISION.md`(명세의 빈 곳과 그에 대한 결정) · `QUALITY.md`(모듈별 품질, 세션 종료 체크리스트)

문서끼리 어긋나면 SPEC > DESIGN > 시안 이미지 순으로 따른다. **PRD·SPEC은 임의로 고치지 않는다.** 명세에 없거나 모호하거나 충돌하는 것, 임의로 정한 것은 `DECISION.md`에 적는다. 사소한 것은 합리적인 가정으로 임시 구현하고, 핵심 기능·보안·비용에 닿는 것은 확정하지 말고 묻는다.

## 작업 방식

- task 하나는 `task-loop` workflow로 돌린다: planner → generator → static_reviewer → unit_tester → e2e_tester → compound → verifier → progress_tracker → cleaner. generator부터 verifier까지는 완료 판정이 나올 때까지 최대 3번 반복하고, 나머지는 한 번씩 돈다.
- **WIP=1.** `state`가 `active`인 task는 하나뿐이고, 그 task가 `passing`이 되기 전에는 다음 task를 시작하지 않는다.
- `task-loop`가 `aborted`나 `blocked`를 돌려주면 **세션을 중단한다.** `report.md`의 사유를 사용자에게 알리고 지시를 기다린다.
- `task-loop`가 끝나면 메인 세션이 갱신분(`PROGRESS.md`, `DECISION.md`, `QUALITY.md`)을 커밋한다. workflow 밖에서 내린 결정이 있으면 `progress_tracker`를 한 번 더 불러 결정과 이유를 넘긴다.
- `task-loop`에 task 번호를 넘기면 그 task를 하고, 새 요구사항을 글로 넘기면 planner가 task로 만든다. `passing` 판정은 verifier만 하고, `DECISION.md`의 Status는 사용자의 말에 따라서만 바꾼다.

## Commands

`make check`가 품질 기준(SPEC 12)의 다섯 명령을 이 순서로 돌린다(make가 없으면 `npm run check`): `npm run typecheck` → `npm run lint` → `npm test` → `npm run build` → `npx playwright test`. 모두 통과해야 하고, 하나라도 실패하면 고친 뒤 처음부터 다시 돌린다.

- 단일 유닛 테스트: `npx vitest run lib/stack.test.ts` · 단일 E2E: `npx playwright test e2e/init.spec.ts` · 개발 서버: `npm run dev`
- task·FR 확인: `node scripts/verify.mjs "FR-08"` (통과한 테스트가 0개면 실패하므로 테스트 이름에 FR 번호를 넣는다)
- DB 스키마는 `supabase/migrations/NNNN_이름.sql`에 쓰고 `node scripts/db.mjs push`로 적용한다(`push --dry-run`으로 먼저 확인, `list`로 상태 확인). 이미 적용된 파일은 고치지 않고 새 파일을 만든다. Integration 테스트(`lib/account.test.ts`)와 E2E는 `.env.local`의 Supabase 프로젝트에 실제로 가입한다.
- 테스트용 이메일 로그인은 `npm run dev`이거나 `ENABLE_TEST_LOGIN=true`일 때만 보인다. Playwright가 띄우는 서버에는 `playwright.config.ts`가 넣어 준다. `npm run start`를 직접 띄워 둘 때는 `ENABLE_TEST_LOGIN=true npm run start`로 띄운다(3000번에 이 값 없이 뜬 서버가 있으면 E2E 로그인이 실패한다). Playwright는 값 없는 서버를 3001번에도 띄워 테스트 로그인이 안 보이는지 확인한다(3001번에 이 값을 켠 서버가 떠 있으면 그 테스트가 실패한다).
- Next.js 16은 이전 버전과 다르다. 코드를 쓰기 전에 `AGENTS.md`의 안내대로 `node_modules/next/dist/docs/`의 해당 가이드를 읽는다.

## 개발 원칙 (어기면 제품이 깨진다)

- **금액 비공개:** 개별 보태기 금액은 본인만 조회한다(RLS). 화면·피드·알림·API JSON 어디에도 남의 금액이 없다.
- **아이템 필수:** 가격이 정해진 물건·티켓만 위시가 된다.
- **70% 규칙:** 목표 = 상품가×0.7을 1,000원 단위로 올림. 70%·아이템 필수·금액 단위는 서버에서 다시 검사한다.
- **편지 봉인:** 공개일 0시(KST) 전에는 주인도 본문을 못 보고, 서버가 본문을 내려 주지 않는다.
- **앱 안에서 돈이 오가지 않는다.** 송금은 주인의 토스·카카오페이 링크(https, 허용 도메인)로 이동한다. 계좌번호는 받지 않는다.
- 시각 계산은 Asia/Seoul 기준이고, 계산 로직은 시계를 주입받는 순수 함수로 만든다. `prefers-reduced-motion`을 존중한다.
- 에셋이 없으면 같은 크기의 회색 자리 표시 이미지를 쓰고 파일명 규칙만 맞춘다.
- PRD의 비목표는 만들지 않고, 열린 질문(PRD 8장)은 임의로 확정하지 않는다.

## 작업 원칙

코드를 쓰거나 리뷰하거나 고칠 때는 Karpathy guidelines를 따른다. 원문: @PRINCIPLE.md
