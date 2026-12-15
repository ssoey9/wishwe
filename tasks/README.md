# tasks

`PRD.md`와 `SPEC.md`(9.5 만드는 순서)를 작업 단위로 묶은 것이다. task 하나가 `NN-slug.md` 파일 하나이고, 파일 번호순으로 진행한다. FR별 상태는 `features.json`에 있다.

각 파일에는 JSON 코드 블록 하나만 있고, 필드는 다섯 개다.

- `id` — `T` + 두 자리 번호. 파일 번호와 같다
- `behavior` — 제목과 포함 FR, 그리고 끝났을 때 관찰되는 동작
- `verification` — 그대로 실행하면 성공·실패가 갈리는 명령. 테스트 이름에 FR 번호를 넣는다는 규칙을 전제로 한다(Unit·Integration은 `node scripts/verify.mjs "패턴"`, E2E는 Playwright `-g`). `scripts/verify.mjs`는 패턴에 맞는 Vitest 테스트만 돌리고, 통과한 테스트가 0개면 실패한다
- `state`
  - `not_started` — 아직 개발을 시작하지 않았다
  - `active` — 현재 세션에서 개발 중이다
  - `blocked` — 모종의 이유로 개발이 중단됐다 (이유를 `evidence`에 적는다)
  - `passing` — 완성됐다
- `evidence` — `passing`의 근거(`report.md` 위치, 검증일, `verification` 결과)나 `blocked`의 이유
