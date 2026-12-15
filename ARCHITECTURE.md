# ARCHITECTURE — 위시위

현재 폴더 구조와 문서 위치를 정리한 지도다. 폴더나 문서 위치가 바뀌면 이 파일을 함께 고친다. 현재 진행 상태는 `PROGRESS.md`에 있다.

## 1. 무엇을 찾을 때 어디를 보나

| 찾는 것 | 파일 |
|---|---|
| 지금 어디까지 왔고 다음에 무엇을 할 차례인가 | [PROGRESS.md](PROGRESS.md) |
| 세션을 시작할 때 돌리는 것 (clock in) | `bash init.sh` ([init.sh](init.sh)) |
| 모듈별 품질 등급, 세션 종료 체크리스트, 정리 기록 | [QUALITY.md](QUALITY.md) |
| 명세의 빈 곳·모호한 곳과 그에 대한 결정 (DEC-번호, Status) | [DECISION.md](DECISION.md) |
| 작업 규칙, 품질 명령, 개발 원칙, 에이전트 작업 순서 | [CLAUDE.md](CLAUDE.md) |
| 코드를 쓸 때의 작업 원칙 (Karpathy guidelines 원문) | [PRINCIPLE.md](PRINCIPLE.md) |
| 무엇을 왜 만드는가 (목표, 비목표, 성공 기준, 열린 질문) | [PRD.md](PRD.md) |
| 기술 환경, 데이터 모델(9.2), 화면 경로(9.3), 만드는 순서(9.5) | [SPEC.md](SPEC.md) 9장 |
| 기능별 규칙과 "확인" 문장 (FR-01~31) | [SPEC.md](SPEC.md) 10장 |
| 테스트 수준(Unit/Integration/E2E)과 품질 기준 | [SPEC.md](SPEC.md) 11~12장 |
| 색 토큰, 글자, 버튼·카드·시트 같은 구성 요소 | [DESIGN.md](DESIGN.md) 3~5장 |
| 화면별 배치와 대응 시안 | [DESIGN.md](DESIGN.md) 7장 |
| 시안과 SPEC이 다른 곳 (SPEC 우선) | [DESIGN.md](DESIGN.md) 8장 |
| 화면 시안 이미지 | `want1.png` ~ `want5.png` (루트) |
| 깜고 캐릭터 참고 그림 | `kkamgo_ex.png` (루트) |
| 지금 할 task, task별 상태 | [tasks/](tasks/) (`NN-slug.md`, 번호순) |
| task 파일 양식과 state 4종의 뜻 | [tasks/README.md](tasks/README.md) |
| FR별 상태 (31개) | [features.json](features.json) |
| 이전 task에서 생긴 문제, 원인, 해결 (feedback) | [COMPOUND.md](COMPOUND.md) |
| task별 완료 판정, 기능별 state와 loop 횟수 | [report.md](report.md) |
| 에이전트 정의 (planner, generator, evaluator 3종, compound, verifier, cleaner, progress_tracker) | [.claude/agents/](.claude/agents/) |
| task 하나를 구현부터 검증까지 돌리는 workflow (최대 3 loop) | [.claude/workflows/task-loop.js](.claude/workflows/task-loop.js) |
| Next.js 16 사용 시 주의 (내장 문서를 먼저 읽을 것) | [AGENTS.md](AGENTS.md), `node_modules/next/dist/docs/` |

## 2. 폴더 구조

```
manitto/
├── CLAUDE.md            작업 규칙 (매 세션 읽힘)
├── ARCHITECTURE.md      이 파일
├── PRINCIPLE.md         작업 원칙 (Karpathy guidelines 원문, CLAUDE.md가 불러온다)
├── PRD.md               제품 요구사항
├── SPEC.md              기능 명세 (구현 기준)
├── DESIGN.md            디자인 기준
├── AGENTS.md            Next.js가 만든 안내 (next dev가 다시 만든다)
├── README.md            create-next-app 기본 안내 (프로젝트 내용 없음)
├── features.json        FR-01~31 상태
├── COMPOUND.md          evaluator가 찾은 문제·원인·해결 기록
├── report.md            task별 완료 판정과 기능별 상태
├── PROGRESS.md          현재 상태, 완성·진행중, 알려진 이슈, 다음 step
├── QUALITY.md           모듈별 품질, 세션 종료 체크리스트, 정리 기록 (cleaner가 쓴다)
├── DECISION.md          모호한 요구사항과 의사결정 기록 (PRD 작성자 확인용)
├── want1~5.png          화면 시안
├── kkamgo_ex.png        깜고 참고 그림
├── images/              에셋 원본 시트 (내용은 DESIGN.md 10장의 표. scripts/cut-assets.py가 잘라 public/assets/에 넣는다)
├── public/assets/       화면이 쓰는 그림 (`종류_번호.png`). scripts/cut-assets.py가 만든다. 손으로 고치지 않는다
│   ├── kkamgo/          body_01(몸 프레임 8개 스프라이트), face_01~05(표정), blink_01~02(깜빡임), zzz_01(자리 표시)
│   ├── hat/             hat_01~09 (09는 자리 표시)
│   └── room/            tree_01(겨울 트리), mailbox_01, board_01(방명록 보드 자리 표시)
│
├── tasks/               task 하나당 파일 하나 (JSON 블록)
│   ├── README.md        양식 설명
│   └── 00-init.md ~ 09-notification-pwa.md
│
├── .claude/
│   ├── agents/          planner, generator, static_reviewer, unit_tester, e2e_tester, compound, verifier, cleaner, progress_tracker
│   ├── workflows/       task-loop.js (planner → generator → evaluator 3종 → compound → verifier → progress_tracker → cleaner)
│   └── settings.local.json
│
├── app/                 Next.js App Router (화면과 서버 경로)
│   ├── layout.tsx       공통 틀 (lang="ko", 글꼴)
│   ├── page.tsx         `/` — 내 방(FR-03): 방, 내 얼굴·닉네임·친구 코드, 꾸미기, 공개 범위, 로그아웃. 방이 없는 사람(게스트·로그인 전)에게는 안내
│   ├── _components/     여러 화면이 함께 쓰는 것
│   │   ├── room.tsx           스포트라이트 방(벽·바닥·전등·빛·물건·깜고). 홈·서랍·친구 방이 같은 look으로 그린다
│   │   ├── kkamgo.tsx         방 안의 깜고(클라이언트). 경과 시간을 재서 lib/kkamgo.ts에 넘긴다. reduced-motion이면 정지
│   │   ├── kkamgo-figure.tsx  깜고 한 장: 몸 스프라이트 + 얼굴 + 모자 겹치기
│   │   ├── face-avatar.tsx    프로필 얼굴(FR-25): 깜고를 얼굴 쪽으로 키워 자른다
│   │   ├── wish-card.tsx      방에 걸린 위시 카드(목표·내 몫·세 구간 막대, 합계·참여자 수는 주인에게만, 개별 금액 없음)
│   │   ├── guestbook.tsx, guestbook-form.tsx  방명록 카드와 쓰기 폼 (FR-22), reactions.tsx  리액션 3종 (FR-23)
│   │   ├── icons.tsx          가는 선 아이콘
│   │   └── ui.ts              버튼·카드·머리글의 클래스 묶음(DESIGN 5장). 새 화면은 여기 것을 쓴다
│   ├── closet/          `/closet` — 꾸미기 서랍(FR-05): page.tsx, closet-drawer.tsx(클라이언트: 탭, 미리보기, 되돌리기, 저장)
│   ├── friends/         `/friends` — 내 프로필 얼굴과 표정 5종(FR-25), 친구 코드·초대·요청·목록·차단(FR-20): page.tsx, face-picker.tsx, friend-add.tsx(코드 입력), friend-list.tsx(받은·보낸 요청, 친구, 차단)
│   ├── feed/            `/feed` — 친구 소식 피드(FR-21): page.tsx, feed-list.tsx(클라이언트: 20개씩 무한 스크롤)
│   ├── room/[userId]/   `/room/[userId]` — 친구가 보는 방(FR-06). 볼 수 없으면 "친구만 볼 수 있어요"
│   ├── w/[id]/          `/w/[id]` — 위시 공유 링크(FR-10). 로그인 없이 그 위시 카드가 걸린 방을 연다: page.tsx, share-button.tsx
│   │   ├── give/        `/w/[id]/give` — 보태기(FR-11~14, 02): page.tsx, give-form.tsx(금액 → 카카오페이 링크 → 보냈어요, 게스트 닉네임)
│   │   ├── letter/      `/w/[id]/letter` — 응원 편지 쓰기(FR-16): page.tsx, letter-form.tsx(편지지 4종, 소품 3개, 500자)
│   │   └── open/        `/w/[id]/open` — 선물 도착·미달 선택·아이템·고마움 인증(FR-15·17~19, 주인만): page.tsx, gift-form.tsx
│   ├── mailbox/         `/mailbox` — 우편함(FR-16): 공개일 전에는 편지 수만, 후에는 위시별 본문
│   ├── wish/new/        `/wish/new` — 위시 등록(FR-07~09, 12): page.tsx, wish-form.tsx(링크 가져오기, 70% 미리보기, 송금 링크)
│   ├── init/            `/init` — T00의 검증용 페이지(스택 목록). `/`가 내 방이 되면서 옮겼다(DEC-021)
│   ├── actions.ts       Server Actions: 소셜 로그인, 테스트 로그인, 가입, 게스트 진입, 로그아웃, 꾸미기 저장, 표정·공개 범위 바꾸기
│   ├── actions.room.test.ts  FR-05·06·25 서버 액션이 값을 다시 검사하는지
│   ├── actions.test.ts  FR-01 테스트 로그인이 꺼진 환경에서 액션이 거절하는지
│   ├── actions.edge.test.ts  FR-01 서버 액션의 경계 사례 (unit_tester 추가): 테스트 로그인, 가입, 게스트 진입
│   ├── nickname-form.tsx  닉네임 폼 (가입, 게스트 진입 공용)
│   ├── login/           `/login` — 카카오·구글, 게스트 진입, 테스트용 이메일 로그인 (page.tsx, test-login-form.tsx)
│   ├── welcome/         `/welcome` — 첫 로그인 뒤 닉네임을 받아 가입
│   ├── auth/callback/   소셜 로그인에서 돌아오는 Route Handler
│   ├── favicon.ico
│   └── globals.css      Tailwind 불러오기, 색 토큰(@theme, DESIGN 3장·10.2), 방 배경·조명 4쌍(.room[data-bg]), 빛·서랍·zzz의 CSS
├── proxy.ts             Supabase 세션 갱신 (Next 16의 proxy, 예전 middleware)
├── lib/                 순수 함수와 그 테스트 (*.test.ts를 옆에 둔다. unit_tester가 더한 경계 사례는 *.edge.test.ts)
│   ├── stack.ts         (테스트: stack.test.ts)
│   ├── nickname.ts      닉네임 규칙 (FR-01) (테스트: nickname.test.ts, nickname.edge.test.ts)
│   ├── guest.ts         게스트 토큰·쿠키 값 (테스트: guest.test.ts, guest.edge.test.ts)
│   ├── test-login.ts    테스트용 이메일 로그인을 켤지 판단 (DEC-002) (테스트: test-login.test.ts, test-login.edge.test.ts)
│   ├── kkamgo.ts        깜고 상태 = f(경과 시간) (FR-04) (테스트: kkamgo.test.ts)
│   ├── season.ts        계절 나무(seasonOf, 시계 주입 KST)와 장식 수 읽기 (FR-26) (테스트: season.test.ts, hat-unlock.test.ts, season-hats.edge.test.ts)
│   ├── look.ts          방과 깜고의 모습: 배경·포즈·표정·모자의 뜻, 고를 수 있는지, 미리보기 (FR-03·05·25) (테스트: look.test.ts)
│   ├── room-access.ts   방 공개 범위 판단 (FR-06) (테스트: room-access.test.ts)
│   ├── friend.ts        친구 코드 형식, 오류 문구 (FR-20) (테스트: friend.test.ts)
│   ├── friends.ts       친구 요청·수락·차단·목록, 피드 읽기 (DB 함수 호출). 테스트 friends.test.ts는 실제 Supabase로 FR-20·21을 확인
│   ├── feed.ts          피드 카드 만들기: 1시간 묶기, 20개씩, 시각 문구 (FR-21) (테스트: feed.test.ts)
│   ├── room.ts          남의 방 읽기, 꾸미기·표정·공개 범위 저장 (DB 함수 호출)
│   ├── room.test.ts     Integration: 실제 Supabase 프로젝트로 FR-03·05·06·25를 확인
│   ├── wish.ts          위시 등록 규칙, 70% 목표 계산, 서울 날짜 (FR-07·08) (테스트: wish.test.ts)
│   ├── product-link.ts  상품 링크 정보 가져오기: og 메타, 3초 제한, SSRF 방어 (FR-09) (테스트: product-link.test.ts)
│   ├── pay-link.ts      송금 링크 허용 도메인 목록과 검사 (FR-12, DEC-030) (테스트: pay-link.test.ts, pay-link.unit-extra.test.ts)
│   ├── give.ts          보태기 금액 검사, 진행률, 오류 문구 (FR-11·14) , 세 구간 막대 폭 gaugeOf (테스트: give.test.ts, gauge.test.ts, gauge.edge.test.ts)
│   ├── gives.ts         보태기 읽기·기록·게스트 기록 옮기기 (DB 함수 호출). 테스트 gives.test.ts는 실제 Supabase로 FR-02·11~14·30을 확인
│   ├── letter.ts        편지 규칙(500자·편지지 4·소품 3), 공개일 0시(KST) 판단 (FR-16) (테스트: gift.test.ts)
│   ├── gift.ts          선물 상자 상태, 미달 선택지, 아이템 이름, 고마움 인증 규칙 (FR-15·17~19) (테스트: gift.test.ts)
│   ├── guestbook.ts     방명록 규칙(40자·스티커 1·하루 5)과 DB 함수 호출, 신고 (FR-22·29·30). 테스트 guestbook.test.ts는 실제 Supabase로 FR-22·23·29·30을 확인
│   ├── reactions.ts     리액션 3종과 수 (FR-23)
│   ├── letters.ts       편지·선물 상자·고마움 인증 (DB 함수 호출). 테스트 letters.test.ts는 실제 Supabase로 FR-15~19를 확인
│   ├── wishes.ts        위시 등록·읽기 (DB 함수 호출). 테스트 wishes.test.ts는 실제 Supabase로 FR-07~10을 확인
│   ├── account.ts       계정 읽기·가입 (Supabase 클라이언트를 받는다)
│   ├── account.test.ts  Integration: 실제 Supabase 프로젝트에 가입해 FR-01을 확인
│   ├── account.edge.test.ts  Integration 경계 사례 (unit_tester 추가): 닉네임 중복·거절, 남의 계정 읽기, 직접 쓰기 차단
│   └── supabase/        server.ts(서버용 클라이언트, 쿠키 세션), testing.ts(Integration 테스트용 가입된 클라이언트)
├── supabase/
│   └── migrations/      DB 스키마·RLS·함수 SQL (번호순, `node scripts/db.mjs push`로 적용). 0001_accounts.sql, 0002_room.sql(꾸미기·표정·공개 범위 저장, 남의 방 읽기), 0003_wishes.sql(wishes, create_wish, get_wish, get_room_wish), 0004_gives.sql(gives, pay_links, give, get_give, claim_guest_gives), 0005_letters_gift.sql(letters, notifications, write_letter, read_letters, open_gift, post_thanks, dev_reveal_today), 0006_read_letters_fix.sql, 0009_friends_feed.sql(friendships, feed_events와 트리거, request_friend·respond_friend·block_user·list_friends·get_feed, get_room에 친구 추가), 0010_guestbook_reactions.sql(banned_words, guestbook, reports, reactions, write_guestbook·read_guestbook·hide_guestbook·report_guestbook·react·get_reactions, write_letter·post_thanks에 금지어 검사), 0011_guestbook_fixes.sql(금지어 공백·줄바꿈 우회 방지, 하루 5개를 계정·KST 기준으로), 0012_react_block_check.sql(react에 주인의 차단 검사 추가), 0013_hat_unlocks.sql(unlock_hats, save_room에 해금 판단, tree_ornaments), 0014_hat09_spring.sql(hat_09 봄 한정, 0015가 대체), 0015_season_hats.sql(season_of, gave_in_season, hat_seasons, is_spring_kst 삭제), 0016_hat_seasons_grant.sql(hat_seasons select 권한), 0017_owner_wish_stats.sql(owner_wish_stats: 주인에게만 합계·참여자 수)
│   (supabase/dev/enable_dev_reveal.sql은 개발 DB 전용이라 push되지 않는다. 0008이 dev_flags 표만 만들고 reveal 줄은 이 파일로 넣는다)
├── e2e/                 Playwright 테스트 (*.spec.ts)
│   ├── init.spec.ts     `/init`
│   ├── account.spec.ts  FR-01 가입·재로그인, 게스트 진입, 소셜 로그인 이동, 테스트 로그인 숨김, 주 버튼 고정
│   ├── letter.spec.ts   FR-16 편지 쓰기, 공개일 전 우편함·선물 상자 봉인
│   ├── wish.spec.ts     FR-07~10 위시 등록, 공유 링크로 들어온 로그인 전 손님
│   ├── give.spec.ts     FR-02·12 송금 링크 거절, 링크 없는 위시, 게스트 보태기와 가입 뒤 기록 이동
│   ├── guestbook.spec.ts  FR-22·23·29: 방명록·숨기기·리액션·금지어
│   ├── friends.spec.ts  FR-20·21, FR-01(친구 유지)·FR-06(친구에게 열린 방): 요청·수락·피드·차단
│   └── room.spec.ts     FR-03·04·05·06·25 내 방, 깜고의 움직임, 꾸미기 서랍, 표정, 공개 범위 (계정 둘이 이어서 쓰는 시나리오)
├── scripts/
│   ├── verify.mjs       verification용. 패턴에 맞는 Vitest 테스트를 돌리고 0개 통과면 실패
│   ├── db.mjs           Supabase DB에 migrations를 적용한다 (list / push / applied). 접속 주소는 출력에서 가린다
│   └── cut-assets.py    images/의 시트를 잘라 public/assets/를 만든다 (Python + Pillow. 원본이 바뀔 때만 돌린다)
│
├── init.sh              세션 시작 루틴: PROGRESS·DECISION 출력 후 make check
├── Makefile             make check → npm run check
├── package.json         스크립트: dev, build, start, lint, typecheck, test, check
├── next.config.ts       Next 설정 (Tailwind는 @tailwindcss/turbopack 로더)
├── tsconfig.json        `@/*` → 루트
├── eslint.config.mjs
├── vitest.config.mts    lib/**, app/** 의 *.test.ts, 경로 별칭 @/
└── playwright.config.ts e2e/, 모바일 Chrome, 빌드된 앱(npm run start)
```

생성물이라 손대지 않는 것: `node_modules/`, `.next/`, `test-results/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`, `package-lock.json`.

## 3. 문서 사이의 관계

```
원본 제안서 (Wishwe_PRD_SPEC_v3.pdf, 저장소 밖)
   ├─ PRD.md ─┐
   ├─ SPEC.md ┼─→ tasks/NN-slug.md ─→ 코드(app/, lib/) + 테스트(lib/*.test.ts, e2e/)
   └─ DESIGN.md ┘         │
      (want*.png)         └─ features.json (FR별 상태)
```

- 어긋날 때의 우선순위: **SPEC > DESIGN > 시안 이미지.** PRD는 SPEC의 배경이다.
- 문서와 코드가 어긋나면 코드를 문서에 맞추거나, 문서를 먼저 고치자고 제안한다.

## 4. 누가 무엇을 고치나

에이전트 정의는 `.claude/agents/`에 있다.

| 에이전트 | 역할 |
|---|---|
| `planner` | `task-loop`의 첫 단계. 할 task를 정하고 시작해도 되는지 확인한다. 새 요구사항은 `tasks/NN-slug.md`로 확장하고 명세의 빈 곳을 `DECISION.md`에 적는다. 코드를 쓰지 않는다 |
| `generator` | task 하나를 구현한다(코드, 테스트). 시작 전에 `COMPOUND.md`를 읽는다 |
| `static_reviewer` | 실행 없이 읽어서 SPEC 일치, 개발 원칙, 디자인 일치, 코드 스타일을 검수한다 |
| `unit_tester` | 현재 task의 기능을 Vitest로 검증하고 빠진 사례를 테스트로 추가한다 |
| `e2e_tester` | Playwright MCP로 지금까지 만든 모든 기능을 처음부터 끝까지 확인한다(회귀, 시안 대조) |
| `compound` | evaluator의 리뷰에서 문제·원인·해결을 뽑아 `COMPOUND.md`에 쌓는다 |
| `verifier` | 기능별 상태를 판정해 `report.md`에 쓰고 state를 바꾸며, 조건을 모두 만족할 때만 task 완료를 선언하고 커밋한다 |
| `cleaner` | `task-loop`의 마지막 단계. 세션 종료 체크리스트를 확인하고 `QUALITY.md`를 쓰고 임시 파일을 정리한다. task가 완료되면 구조와 harness도 점검한다 |
| `progress_tracker` | `task-loop`에서 verifier 다음 단계. `PROGRESS.md`를 갱신하고 `DECISION.md`에 빠진 결정을 채운다 |

static_reviewer, unit_tester, e2e_tester를 묶어 evaluator라고 부른다. 셋 다 항상 의심하고 구현 코드를 고치지 않는다.

| 대상 | 쓰는 에이전트 | 나머지 |
|---|---|---|
| `PRD.md`, `SPEC.md` | 사용자가 직접 지시할 때만 planner | 읽기만. 임의로 고치지 않는다 |
| `tasks/` 새 파일, `behavior`·`verification` | planner | 고치지 않음 |
| task·FR의 `state` | planner가 `not_started`로 만들고, generator가 `active`·`blocked`로, verifier가 `passing`과 `evidence`를 적는다 | evaluator와 compound는 고치지 않음 |
| 코드 (`app/`, `lib/`) | generator | 고치지 않음 |
| 테스트 | generator. unit_tester는 `*.test.ts` 추가만 | 고치지 않음 |
| `COMPOUND.md` | compound | generator가 시작 전에 읽는다 |
| `report.md` | verifier | 읽기만 |
| `PROGRESS.md` | progress_tracker | 세션을 시작할 때 읽는다 |
| `QUALITY.md` | cleaner | 읽기만. cleaner는 `features.json`을 `report.md`의 판정에 맞추기도 한다(새 판정은 하지 않는다) |
| `DECISION.md` | planner·generator가 항목 추가, progress_tracker가 빠진 것 보충 | Status는 사용자의 말에 따라 메인 세션만 바꾼다 |
| `ARCHITECTURE.md` | generator (구조가 바뀌면) | 읽기만 |

한 task의 흐름(`task-loop` workflow): planner → generator → static_reviewer → unit_tester → e2e_tester → compound → verifier → progress_tracker → cleaner. planner가 할 task를 정하고 시작해도 되는지 확인한다(안 되면 바로 `blocked`). generator부터 verifier까지는 완료 판정이 나올 때까지 최대 3번 반복하고, 3번째에도 완료가 아니면 verifier가 `report.md`에 중단 사유를 적는다. 어떻게 끝났든(완료·blocked·중단) progress_tracker와 cleaner가 한 번씩 돌고, 그 뒤 메인 세션이 갱신분을 커밋한다.

## 5. 앞으로 생길 자리

아직 없지만 SPEC과 DESIGN이 정해 둔 위치다. 만들 때 이 표를 2장으로 옮긴다.

| 무엇 | 위치 | 근거 |
|---|---|---|
| 남은 화면 경로 (`/w/[wishId]`, `/wish/new`, `/feed`, `/mailbox`, `/notifications` 등) | `app/` 아래 같은 경로 | SPEC 9.3 |
| 남은 계산 로직 (목표, 진행률, 봉인, 시즌, 해금, 피드 묶기) | `lib/` | SPEC 9.1 |
| 남은 이미지 에셋 (위시 아이템, 계절 나무 3종, 장식, 편지지, 소품) | `public/assets/` (`scripts/cut-assets.py`에 더한다) | SPEC 9.4, DESIGN 6장 |
| E2E 리뷰 스크린샷 | `test-results/e2e-review/` | e2e_tester 정의 |

공용 컴포넌트는 `app/_components/`에 둔다(T01 화면은 아직 자기 파일 안의 클래스 묶음을 쓴다). DB 스키마와 RLS 정책은 `supabase/migrations/`에 둔다.

## 6. 명령과 설정 메모

품질 명령과 그 순서는 `CLAUDE.md`에 있다. 여기에는 그 배경을 적는다.

- 스택: Next.js 16 App Router + React 19 + TypeScript, Tailwind 4(`@tailwindcss/turbopack` 로더, PostCSS 설정 없음), Supabase(`@supabase/supabase-js`, `@supabase/ssr`), Vitest, Playwright, Vercel. 상세는 SPEC 9장.
- `npm run typecheck`는 `next typegen`을 먼저 돌린다. `LayoutProps` 같은 전역 타입이 생성물이라 없으면 `tsc`가 실패한다.
- Vitest는 `lib/**`와 `app/**`의 `*.test.ts`만 본다(node 환경). 이름으로 고르려면 `-t "이름"`.
- Playwright는 `e2e/`의 `*.spec.ts`를 모바일 Chrome으로 돌리고, `npm run start`로 빌드된 앱을 두 개 띄운다: 3000번(`ENABLE_TEST_LOGIN=true`)과 3001번(값 없음, 테스트 로그인이 안 보이는지 확인용). 처음 한 번은 `npx playwright install chromium`이 필요하다.
- DB 스키마 적용: Supabase CLI(`supabase`, devDependency)를 `scripts/db.mjs`로 감싸서 쓴다. 접속 주소는 `.env.local`의 `SUPABASE_DB_URL`(Session pooler 주소, 비밀번호 포함)이고 이 스크립트만 읽는다. 앱 코드에서는 읽지 않고, 이름에 `NEXT_PUBLIC_`을 붙이지 않는다. 할 수 있는 것은 상태 보기(`list`), 새 파일 적용(`push`, `push --dry-run`), 손으로 실행한 파일을 적용됨으로 표시(`applied 번호`)뿐이다(DEC-016).
- `scripts/verify.mjs`가 필요한 이유: `vitest -t`는 이름이 맞는 테스트가 하나도 없어도 성공으로 끝난다.
- 에셋: `python scripts/cut-assets.py`가 `images/`의 시트에서 그림을 하나씩 찾아 잘라 `public/assets/`에 쓴다(뒤에 폴더를 주면 겹친 모습의 미리보기도 쓴다). 얼굴·모자를 몸에 얹는 위치 값이 이 스크립트에 있고, 프레임별 머리 높이는 스크립트가 출력한 값을 `app/_components/kkamgo-figure.tsx`의 HEAD_TOP에 옮겨 적는다(DEC-023). 화면에서는 `<img>` 대신 CSS 배경(스프라이트)으로 그린다.
- Cache Components에서는 지나온 화면이 가려진 채 문서에 남는다. E2E에서 `getByTestId`는 가려진 화면의 것도 잡으므로 `.filter({ visible: true })`나 role로 고른다(`e2e/room.spec.ts`).
- 환경 변수는 `.env.local`에 둔다(git에 올라가지 않는다). 지금 코드가 읽는 것은 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`다. 테스트용 이메일 로그인은 `ENABLE_TEST_LOGIN=true`로 켠다(`playwright.config.ts`가 넣는다).
- git은 로컬 저장소만 쓴다(원격 없음). task가 완료되면 verifier가 커밋하고, `PROGRESS.md`·`DECISION.md`·`QUALITY.md` 갱신분은 메인 세션이 커밋한다.
- `make check`는 품질 명령 다섯 개를 순서대로 돌린다. 실제 내용은 `package.json`의 `check` 스크립트이고 `Makefile`은 그것을 부른다. 이 컴퓨터에는 make가 없어서(2026-12-09) `init.sh`는 make가 없으면 `npm run check`를 돌린다.
- `init.sh`와 `Makefile`은 줄바꿈이 LF여야 한다. `.gitattributes`가 git이 CRLF로 바꾸지 않게 한다.
