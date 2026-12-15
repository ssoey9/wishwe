export const meta = {
  name: 'task-loop',
  description: 'task 하나를 planner → generator → static_reviewer → unit_tester → e2e_tester → compound → verifier → progress_tracker → cleaner 순으로 돌린다. generator부터 verifier까지는 완료가 나올 때까지 최대 3번 반복한다',
  whenToUse: 'task 하나를 계획 확인부터 구현, 검증, 진행 기록, 정리까지 끝낼 때. args로 task id(예: "T01")나 새 요구사항 글을 주거나, 비우면 active인 task, 없으면 번호순으로 not_started인 첫 task를 한다.',
  phases: [
    { title: 'Plan', detail: 'planner가 할 task를 정하고 시작해도 되는지 확인한다(새 요구사항이면 task로 만든다)' },
    { title: 'Generate', detail: 'generator가 task를 구현하거나 지난 loop의 지적을 고친다' },
    { title: 'Static review', detail: 'static_reviewer가 SPEC·DESIGN·스타일을 대조한다' },
    { title: 'Unit test', detail: 'unit_tester가 현재 task의 기능을 테스트한다' },
    { title: 'E2E test', detail: 'e2e_tester가 Playwright MCP로 전체 기능을 확인한다' },
    { title: 'Compound', detail: 'compound가 문제·원인·해결을 COMPOUND.md에 적는다' },
    { title: 'Verify', detail: 'verifier가 report.md를 쓰고 완료 여부를 판정한다(3번 안에 완료되지 않으면 중단 사유를 적는다)' },
    { title: 'Progress', detail: '끝날 때 한 번: progress_tracker가 PROGRESS.md를 갱신하고 DECISION.md에 빠진 결정을 채운다' },
    { title: 'Clean', detail: '끝날 때 한 번: cleaner가 세션 종료 체크리스트를 확인하고 QUALITY.md를 쓰고 임시 파일을 정리한다' },
  ],
}

const MAX_LOOPS = 3

// 요청: task id("T01"), 새 요구사항 글, 또는 빈 값. 따옴표째 넘어온 값도 받는다.
const requested = (typeof args === 'string' ? args : args && args.taskId ? args.taskId : '')
  .trim()
  .replace(/^"|"$/g, '')

const PLANNER_SCHEMA = {
  type: 'object',
  properties: {
    taskId: { type: 'string', description: '이번에 할 task의 id (예: T02)' },
    ready: { type: 'boolean', description: '지금 시작해도 되면 true' },
    reason: { type: 'string', description: 'ready가 false일 때 시작할 수 없는 이유. true면 빈 문자열' },
    brief: { type: 'string', description: 'generator에게 넘길 메모: 따라야 할 DECISION 항목, 이 task로 미뤄 둔 확인, 반복된 문제' },
    created: { type: 'array', items: { type: 'string' }, description: '새로 만든 task 파일 경로. 없으면 빈 배열' },
  },
  required: ['taskId', 'ready', 'reason', 'brief', 'created'],
}

const GENERATOR_SCHEMA = {
  type: 'object',
  properties: {
    taskId: { type: 'string', description: '작업한 task의 id (예: T03)' },
    blocked: { type: 'boolean', description: '더 진행할 수 없어 task를 blocked로 바꿨으면 true' },
    blockedReason: { type: 'string' },
    changedFiles: { type: 'array', items: { type: 'string' } },
    report: { type: 'string', description: '바꾼 내용, verification과 품질 명령의 실제 결과, 하지 못한 것' },
  },
  required: ['taskId', 'blocked', 'changedFiles', 'report'],
}

const VERIFIER_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['완료', '미완료', 'blocked'] },
    features: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          state: { type: 'string', enum: ['pass', 'fail', 'blocked', '미검증'] },
          loop: { type: 'number' },
          note: { type: 'string' },
        },
        required: ['id', 'state', 'loop'],
      },
    },
    remaining: { type: 'string', description: '미완료일 때 다음 loop에서 generator가 고쳐야 할 것' },
  },
  required: ['verdict', 'features', 'remaining'],
}

// 이번 실행에서 에이전트들이 보고한 것. 끝날 때 progress_tracker에게 넘긴다.
const notes = []
// 마지막 loop의 evaluator 리뷰 원문. 끝날 때 progress_tracker와 cleaner에게 넘긴다.
let lastReviews = ''

// 마지막 두 단계: 어떻게 끝났든 progress_tracker → cleaner가 한 번씩 돈다
// (에이전트가 결과를 못 돌려준 오류 종료는 제외).
async function finish(result) {
  const summary =
    `task-loop가 ${result.taskId}를 '${result.status}'로 끝냈다(loop ${result.loops}회).` +
    (result.reason ? ` 사유: ${result.reason}` : '')

  const progress = await agent(
    `${summary}\n\nPROGRESS.md를 갱신하고 DECISION.md에 빠진 결정이 있으면 채운다. 커밋하지 않는다. ` +
      `아래는 이번 실행에서 에이전트들이 보고한 내용이다.\n\n${notes.join('\n\n') || '(보고 없음)'}\n\n` +
      `## 마지막 loop의 evaluator 리뷰\n${lastReviews || '(없음)'}`,
    { agentType: 'progress_tracker', phase: 'Progress', label: `progress_tracker · ${result.taskId} ${result.status}` },
  )

  const mode =
    result.status === 'passed'
      ? 'task가 완료됐다. 세션 종료 체크리스트, Quality Document, immediate cleanup, periodic cleanup을 모두 한다.'
      : `task가 ${result.status}로 끝났다. 세션 종료 체크리스트와 Quality Document만 하고, 아무것도 지우지 않는다(다음 loop가 증거로 쓴다).`
  const cleanPrompt =
    `${summary} ${mode}\n\n## 마지막 loop의 evaluator 리뷰 (Code conventions 판단에 쓴다)\n${lastReviews || '(없음)'}`
  const clean = await agent(cleanPrompt, {
    agentType: 'cleaner',
    phase: 'Clean',
    label: `cleaner · ${result.taskId} ${result.status}`,
  })

  return {
    ...result,
    progress: progress || '(progress_tracker가 결과를 돌려주지 못함. PROGRESS.md를 직접 확인한다)',
    cleaner: clean || '(cleaner가 결과를 돌려주지 못함. QUALITY.md를 직접 확인한다)',
  }
}

// 0. planner
const plan = await agent(
  `task-loop의 첫 단계다. 요청: ${requested || '(없음)'}\n\n` +
    `정의의 "task-loop의 첫 단계로 불렸을 때" 절차대로 할 task를 정하고, 시작해도 되는지 확인하고, generator에게 넘길 메모를 써서 돌려준다.`,
  { agentType: 'planner', phase: 'Plan', label: `planner · ${requested.slice(0, 24) || '다음 task'}`, schema: PLANNER_SCHEMA },
)
if (!plan) {
  return { status: 'error', taskId: requested, loop: 0, reason: 'planner가 결과를 돌려주지 못했다. 상태를 확인한 뒤 다시 실행한다.' }
}

let taskId = plan.taskId
notes.push(
  `## planner 보고 (${taskId})\n시작 가능: ${plan.ready ? '예' : '아니오'}${plan.reason ? ` (${plan.reason})` : ''}\n` +
    `새로 만든 task: ${plan.created.join(', ') || '없음'}\n\n${plan.brief}`,
)

if (!plan.ready) {
  log(`${taskId}: planner가 시작할 수 없다고 판단했다`)
  return await finish({
    status: 'blocked',
    taskId,
    loops: 0,
    features: [],
    reason: plan.reason,
    instruction: 'task를 시작할 수 없다. 다음 task로 넘어가지 말고 사용자에게 이유를 알린다.',
  })
}

let feedback = null
let last = null

for (let loop = 1; loop <= MAX_LOOPS; loop++) {
  const ctx = `task ${taskId}, loop ${loop}/${MAX_LOOPS}`
  log(`${ctx} 시작`)

  // 1. generator
  const genPrompt = feedback
    ? `task ${taskId}의 loop ${loop}이다. 지난 loop에서 완료 판정을 받지 못했다. 아래 지적만 고쳐라. 새 기능을 더하지 않는다.\n\n` +
      `## verifier가 남긴 것\n${feedback.remaining}\n\n` +
      `## static_reviewer 리뷰\n${feedback.staticReview}\n\n` +
      `## unit_tester 리뷰\n${feedback.unitReview}\n\n` +
      `## e2e_tester 리뷰\n${feedback.e2eReview}\n\n` +
      `고친 뒤 task의 verification 명령과 품질 명령 5개를 다시 돌리고, 지적마다 무엇을 어떻게 고쳤는지 report에 적어라.`
    : `task ${taskId}를 구현하라. 시작 전에 COMPOUND.md를 읽어 이전 task의 문제를 반복하지 않게 한다. 작업한 task의 id를 taskId로 돌려준다.\n\n` +
      `## planner의 메모\n${plan.brief || '(없음)'}`

  const gen = await agent(genPrompt, {
    agentType: 'generator',
    phase: 'Generate',
    label: `generator · ${ctx}`,
    schema: GENERATOR_SCHEMA,
  })
  if (!gen) {
    return { status: 'error', taskId, loop, reason: 'generator가 결과를 돌려주지 못했다. 상태를 확인한 뒤 다시 실행한다.' }
  }
  const genSummary = `## generator 보고 (${ctx})\n바꾼 파일: ${gen.changedFiles.join(', ') || '없음'}\n\n${gen.report}`
  notes.push(genSummary)

  let staticReview = '(실행하지 않음: generator가 blocked를 보고함)'
  let unitReview = staticReview
  let e2eReview = staticReview

  if (!gen.blocked) {
    // 2. static_reviewer → 3. unit_tester → 4. e2e_tester (순서대로)
    staticReview =
      (await agent(
        `${ctx}. tasks/ 의 ${taskId} 파일을 기준으로 generator의 변경을 검수하고, 정해진 반환 형식대로 리뷰를 돌려준다.\n\n${genSummary}`,
        { agentType: 'static_reviewer', phase: 'Static review', label: `static_reviewer · ${ctx}` },
      )) || '(리뷰 없음: static_reviewer가 결과를 돌려주지 못함)'

    unitReview =
      (await agent(
        `${ctx}. tasks/ 의 ${taskId} 파일에 적힌 기능을 테스트하고, 정해진 반환 형식대로 리뷰를 돌려준다.\n\n${genSummary}`,
        { agentType: 'unit_tester', phase: 'Unit test', label: `unit_tester · ${ctx}` },
      )) || '(리뷰 없음: unit_tester가 결과를 돌려주지 못함)'

    e2eReview =
      (await agent(
        `${ctx}. 현재 task는 ${taskId}다. passing인 task의 기능까지 포함해 처음부터 끝까지 확인하고, 정해진 반환 형식대로 리뷰를 돌려준다.\n\n${genSummary}`,
        { agentType: 'e2e_tester', phase: 'E2E test', label: `e2e_tester · ${ctx}` },
      )) || '(리뷰 없음: e2e_tester가 결과를 돌려주지 못함)'
  }

  const reviews =
    `## static_reviewer 리뷰\n${staticReview}\n\n` +
    `## unit_tester 리뷰\n${unitReview}\n\n` +
    `## e2e_tester 리뷰\n${e2eReview}`
  lastReviews = reviews

  // 5. compound
  await agent(
    `${ctx}. 아래 evaluator 리뷰와 generator 보고를 받아 COMPOUND.md를 갱신한다. ` +
      `새 문제는 항목으로 추가하고, 이전 loop에서 "FIX : 미해결"로 남긴 항목이 이번 generator 보고로 고쳐졌으면 FIX를 채운다.\n\n` +
      `${reviews}\n\n${genSummary}` +
      (gen.blocked ? `\n\ngenerator가 blocked를 보고했다. 이유: ${gen.blockedReason || '(없음)'}` : ''),
    { agentType: 'compound', phase: 'Compound', label: `compound · ${ctx}` },
  )

  // 6. verifier
  const verdict = await agent(
    `${ctx}. 아래는 이번 loop의 evaluator 리뷰다. task ${taskId}를 검증하고 report.md, task 파일, features.json을 갱신한 뒤 판정을 돌려준다.\n\n` +
      reviews +
      (gen.blocked ? `\n\ngenerator가 task를 blocked로 바꿨다. 이유: ${gen.blockedReason || '(없음)'}` : ''),
    { agentType: 'verifier', phase: 'Verify', label: `verifier · ${ctx}`, schema: VERIFIER_SCHEMA },
  )
  if (!verdict) {
    return { status: 'error', taskId, loop, reason: 'verifier가 판정을 돌려주지 못했다. report.md를 확인한 뒤 다시 실행한다.' }
  }
  last = verdict
  notes.push(`## verifier 판정 (${ctx})\n판정: ${verdict.verdict}\n남은 것: ${verdict.remaining || '없음'}`)
  log(`${ctx} 판정: ${verdict.verdict}`)

  if (verdict.verdict === '완료') {
    return await finish({ status: 'passed', taskId, loops: loop, features: verdict.features })
  }
  if (verdict.verdict === 'blocked' || gen.blocked) {
    return await finish({
      status: 'blocked',
      taskId,
      loops: loop,
      features: verdict.features,
      reason: gen.blockedReason || verdict.remaining,
      instruction: 'task가 blocked다. 다음 task로 넘어가지 말고 사용자에게 이유를 알린다.',
    })
  }

  feedback = { remaining: verdict.remaining, staticReview, unitReview, e2eReview }
}

// 3번 안에 완료가 나오지 않았다: verifier가 중단 사유를 report.md에 남긴다.
log(`${taskId}: ${MAX_LOOPS}번 반복했지만 완료 판정이 나오지 않아 중단한다`)

const abort = await agent(
  `task ${taskId}가 loop ${MAX_LOOPS}번을 모두 썼는데도 완료 판정을 받지 못했다. 정의의 "중단 기록" 절차대로 처리한다. ` +
    `다시 검증하지 말고 기록만 한다.\n\n` +
    `## 마지막 판정\n${JSON.stringify(last, null, 2)}\n\n` +
    `## 마지막 loop의 리뷰\n### static_reviewer\n${feedback.staticReview}\n\n### unit_tester\n${feedback.unitReview}\n\n### e2e_tester\n${feedback.e2eReview}`,
  { agentType: 'verifier', phase: 'Verify', label: `verifier · ${taskId} 중단 기록` },
)

return await finish({
  status: 'aborted',
  taskId,
  loops: MAX_LOOPS,
  features: last ? last.features : [],
  reason: last ? last.remaining : '',
  abortRecord: abort || '(verifier가 중단 기록을 돌려주지 못함. report.md를 직접 확인한다)',
  instruction: '세션을 중단한다. 다음 task를 시작하지 말고, report.md의 중단 사유를 사용자에게 알린 뒤 지시를 기다린다.',
})
