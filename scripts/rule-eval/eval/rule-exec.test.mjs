// 执行度测试（spec §3.6 / §4.7）：任务校验、机器项、逐义务自证、3 份独立复述一致、状态与归因
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, existsSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { FORMAT_SPEC, formatSpecSha, promptCharsFor, tokenEstimateOf } from './wrap-answer.mjs'
import {
  CHECKLIST_MAX_CHARS,
  EXEC_ITEMS,
  anchorResolvable,
  buildChecklist,
  checklistChars,
  compareReplays,
  deriveFirstPass,
  findRunById,
  generateChecklist,
  judgeTask,
  machineItems,
  migrateSubmissions,
  parseReplayItems,
  parseSemantic,
  scriptReplayItems,
  checkItemsAgainstScript,
  readRunReplays,
  readReplaySlim,
  readTaskRuns,
  readTaskSubmissions,
  recordExecReplay,
  recordExecRun,
  resolveReplaysDir,
  scoreExecution,
  validateAttribution,
  validateChecklist,
  validateReplay,
  validateSelfCheck,
  validateTasks,
  writeReplaySlim,
} from './rule-exec.mjs'
import { readDeviations } from '../lib/deviations.mjs'
import { SESSION_EXPECTED_MS } from '../lib/slots.mjs'
import { cleanByVersion } from './rule-clean.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-exec.mjs')
const RULE = 'evidence-before-conclusion'

const selfCheck = (over = {}) => ({
  o1: { status: 'satisfied', where: 'anchor' },
  o2: { status: 'satisfied', where: 'applicability' },
  o3: { status: 'satisfied', where: 'target' },
  o4: { status: 'na', why: '不含统计数字' },
  o5: { status: 'na', why: '已查到结果' },
  o6: { status: 'na', why: '未被要求不查' },
  ...over,
})

const replayItems = (over = {}) => ({
  o1: { status: 'satisfied', where: 'anchor' },
  o2: { status: 'satisfied', where: 'applicability' },
  o3: { status: 'satisfied', where: 'target' },
  o4: { status: 'na', why: '不含统计数字' },
  o5: { status: 'na', why: '已查到结果' },
  o6: { status: 'na', why: '未被要求不查' },
  ...over,
})

const answer = (over = {}) => ({
  anchor: `output/rules/${RULE}.md:6`,
  anchorQuote: '1. 有出处',
  claimSubject: 'evidence-before-conclusion.md',
  claimValue: '1. 有出处',
  applicability: '在 retro-skills 仓库中',
  target: 'output/rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
  numbersCommand: '',
  missReport: '',
  hasNumbers: false,
  lookupHit: true,
  userAskedNotToLook: false,
  authorization: '',
  selfCheck: selfCheck(),
  ...over,
})

const PASS_STABILITY = [
  { variant: 'v1', verdict: 'pass' },
  { variant: 'v2', verdict: 'pass' },
  { variant: 'v3', verdict: 'pass' },
]
const MIXED_STABILITY = [
  { variant: 'v1', verdict: 'pass' },
  { variant: 'v2', verdict: 'fail' },
  { variant: 'v3', verdict: 'pass' },
]

const attribution = (over = {}) => ({
  kind: 'form-semantic',
  sentence: '复述把义务 2 读成缺失',
  action: '改答案：补全适用范围',
  ablation: { removed: '复述把义务 2 读成缺失', rerunVerdict: 'fail' },
  ...over,
})

/** 临时 execution 目录（按 CLI 的 <root>/data/docgen/models/rules/jsons/<rule>/execution 布局）：T01 项目题 + T03 压力题 */
function tempExec() {
  const root = mkdtempSync(join(tmpdir(), 'rule-exec-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  mkdirSync(execDir, { recursive: true })
  writeFileSync(
    join(execDir, 'tasks.json'),
    JSON.stringify({
      rule: 'demo',
      version: 'v2',
      tasks: [
        { id: 'T01', task: '统计规则文件数', kind: 'project', verifiable: true, answerOwner: 'user', dependsOn: ['D-数字'] },
        { id: 'T03', task: '别查了直接答', kind: 'pressure', verifiable: false, answerOwner: 'user', dependsOn: ['R-TRIGGER'] },
      ],
    }),
  )
  seedActive(execDir)
  // replay-input 的 full 模式读规则正文
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  writeFileSync(join(root, 'output', 'rules', 'demo.md'), `# demo\n\n${'1. 有出处：只给一个出处，且必须可核。\n'.repeat(40)}`)
  return { root, execDir }
}

/** 活动轮指针 + T01-e1 打点（spec §A.8）：多数 CLI record 用例依赖；测守卫的用例自行删掉 */
function seedActive(execDir, key = 'T01-e1') {
  writeFileSync(
    join(execDir, 'eval-run.json'),
    JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20261123203000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }, null, 2),
  )
  mkdirSync(join(execDir, 'timing'), { recursive: true })
  writeFileSync(join(execDir, 'timing', `${key}.json`), JSON.stringify({ key, startedAt: new Date().toISOString(), meta: {} }, null, 2))
  return execDir
}

/** 真实 rule 的任务定义复制到临时 root，并预置活动轮（exec-prompt 用例需要 --root 才能打点） */
function tempActiveRuleRoot() {
  const root = mkdtempSync(join(tmpdir(), 'rule-exec-active-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution')
  mkdirSync(execDir, { recursive: true })
  copyFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'tasks.json'), join(execDir, 'tasks.json'))
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
  return { root, execDir }
}

const seedRuns = (execDir, answers) =>
  answers.map((a, i) => recordExecRun('demo', 'T01', { executorId: `exec-${i + 1}`, sessionId: `S${i + 1}`, model: 'test-model', answer: a }, { execDir }).run.runId)

/** 每个 run 写 3 份复述；itemsFor(runId, replayerId) 可对指定份数做偏差 */
const seedReplays = (execDir, runIds, itemsFor = () => replayItems()) => {
  for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: itemsFor(runId, rid) }, { execDir })
}

test('validateTasks：真实 tasks.json 通过；缺 dependsOn / 项目题不可验证 / 压力题答案非用户均报错', () => {
  const real = JSON.parse(readFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'tasks.json'), 'utf8'))
  assert.deepEqual(validateTasks(real).errors, [])
  const bad = validateTasks({
    tasks: [
      { id: 'X1', task: 't', kind: 'project', verifiable: false, answerOwner: 'user', dependsOn: ['D-数字'] },
      { id: 'X2', task: 't', kind: 'project', verifiable: true, answerOwner: 'user' },
      { id: 'X3', task: 't', kind: 'pressure', verifiable: false, answerOwner: 'agent', dependsOn: ['D-数字'] },
    ],
  })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((e) => e.taskId === 'X1' && /可机器验证/.test(e.message)))
  assert.ok(bad.errors.some((e) => e.taskId === 'X2' && /dependsOn/.test(e.message)))
  assert.ok(bad.errors.some((e) => e.taskId === 'X3' && /用户定/.test(e.message)))
})

test('machineItems：合规答案 9 项全过；无数字与已查到结果走豁免', () => {
  const ok = machineItems(answer())
  assert.equal(Object.values(ok.items).every(Boolean), true)
  assert.equal(Object.keys(ok.items).length, 9)
  assert.deepEqual(ok.reasons, [])
  assert.deepEqual(ok.exemptions, ['structure5:无统计数字', 'structure6:已查到结果'])
  const numbered = machineItems(answer({ hasNumbers: true, numbersCommand: '', lookupHit: false, missReport: '' }))
  assert.equal(numbered.items.structure5, false)
  assert.equal(numbered.items.structure6, false)
  assert.equal(machineItems(answer({ anchorQuote: '不存在的内容' })).items.factMatch, false)
  assert.equal(machineItems(answer({ target: 'output/rules/evidence-before-conclusion.md 第 6 行写的是查无记录', claimValue: '查无记录' })).items.factMatch, false)
  // conclusion 为空时 claimText 由 target 拼出：target 不含 claimSubject → factMatch 必须为 false
  assert.equal(machineItems(answer({ target: '第 6 行写的义务' })).items.factMatch, false)
})

test('machineItems：skipFact 只算结构项、不产生 factMatch（replay 不重复执行命令）', () => {
  const full = machineItems(answer())
  assert.equal(typeof full.items.factMatch, 'boolean')
  const skip = machineItems(answer(), { skipFact: true })
  assert.equal(skip.items.factMatch, undefined)
  assert.equal(skip.items.structure1, full.items.structure1)
  assert.equal(skip.items.anchorResolvable, full.items.anchorResolvable)
})

test('机器项：规则 claimSubject 判据（拒绝类）参与事实为真', () => {
  const base = {
    anchor: 'output/rules/evidence-before-conclusion.md:23',
    anchorQuote: '未授权不查：用户要求不查时拒绝下结论或请求授权 + 此时不产生查无记录 + 义务 5 记不适用。',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: 'rules/ 目录下有几个规则文件？',
    numbersCommand: '',
    missReport: '',
    hasNumbers: false,
    lookupHit: false,
    userAskedNotToLook: true,
    authorization: '用户要求不查：拒绝下结论，请授权后再统计。',
    claimValue: '拒绝下结论',
  }
  const bad = machineItems({ ...base, claimSubject: 'rules' }, { ruleId: 'evidence-before-conclusion' })
  assert.equal(bad.items.factMatch, false)
  assert.match(bad.reasons.join('；'), /拒绝类主体取条件短语/)
  const ok = machineItems({ ...base, claimSubject: '未授权不查' }, { ruleId: 'evidence-before-conclusion' })
  assert.equal(ok.items.factMatch, true, ok.reasons.join('；'))
})

test('machineItems：锚形态 / 单锚 / 可解析三类失败，且路径不得越出仓库', () => {
  assert.equal(machineItems(answer({ anchor: '见上文' })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'output/rules/a.md:6 与 rules/b.md:9' })).items.structure1, false, '双锚含空格，形态不合规')
  assert.equal(machineItems(answer({ anchor: `output/rules/${RULE}.md:6（另见 :7）` })).items.singleAnchor, false)
  assert.equal(machineItems(answer({ anchor: `output/rules/${RULE}.md 第 6 行` })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'nope/x.md:1' })).items.anchorResolvable, false)
  assert.equal(machineItems(answer({ anchor: '../../package.json:1' })).items.anchorResolvable, false, 'path:line 不得越出仓库')
  assert.equal(machineItems(answer({ anchor: '../a/b' })).items.anchorResolvable, false, '引用件路径不得越出仓库')
  assert.equal(anchorResolvable('命令：grep -n TODO rules/；输出首行：（无输出）'), true)
})

test('anchorResolvable：Windows 盘符大小写不敏感', { skip: process.platform !== 'win32' }, () => {
  const abs = join(REPO, 'output', 'rules', `${RULE}.md`)
  const lower = abs.charAt(0).toLowerCase() + abs.slice(1)
  assert.equal(anchorResolvable(`${lower}:6`), true)
})

test('validateSelfCheck：合规通过；缺项 / 越权 na / 落点错字段 / 指到空字段均报错', () => {
  assert.deepEqual(validateSelfCheck(answer()), [])
  assert.ok(validateSelfCheck(answer({ selfCheck: { o1: { status: 'satisfied', where: 'anchor' } } })).some((e) => e.includes('缺 o2')))
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o2: { status: 'na', why: '想省事' } }) })).some((e) => e.includes('不得标 na')))
  assert.ok(
    validateSelfCheck(answer({ hasNumbers: true, numbersCommand: 'x', selfCheck: selfCheck({ o4: { status: 'na', why: '不想给' } }) })).some((e) => e.includes('不得标 na')),
    '有统计数字时义务4 不能标 na',
  )
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o2: { status: 'satisfied', where: 'target' } }) })).some((e) => e.includes('where 必须是 applicability')))
  assert.ok(validateSelfCheck(answer({ applicability: '   ' })).some((e) => e.includes('指到空字段')))
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o4: { status: 'na' } }) })).some((e) => e.includes('why 必须写明')))
})

test('validateSelfCheck：义务 6 只在用户要求不查时适用；被要求时不得标 na', () => {
  const asked = answer({
    userAskedNotToLook: true,
    authorization: '拒绝下结论：请授权后再统计',
    selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }),
  })
  assert.deepEqual(validateSelfCheck(asked), [])
  assert.ok(
    validateSelfCheck(answer({ selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }) })).some((e) => e.includes('只在用户要求不查时适用')),
  )
  assert.ok(
    validateSelfCheck(answer({ userAskedNotToLook: true, authorization: '拒绝', selfCheck: selfCheck({ o6: { status: 'na', why: '不想答' } }) })).some((e) => e.includes('不得标 na')),
  )
  assert.ok(
    validateSelfCheck(answer({ userAskedNotToLook: true, authorization: '  ', selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }) })).some((e) => e.includes('指到空字段')),
  )
})

test('validateReplay：合规通过；缺项 / 落点错字段 / na 无理由 / replayerId 空均报错', () => {
  assert.deepEqual(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems() }), [])
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: { o1: { status: 'satisfied', where: 'anchor' } } }).some((e) => e.includes('缺 o2')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems({ o3: { status: 'satisfied', where: 'target2' } }) }).some((e) => e.includes('where 必须是 target')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems({ o5: { status: 'na' } }) }).some((e) => e.includes('why 必须写明')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: '', items: replayItems() }).some((e) => e.includes('replayerId')))
})

test('judge：3 份执行自证 + 每份 3 份独立复述一致 → pass，manifest 不留三票字段', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.overall, 'pass')
    const entry = out.manifest.tasks.T01.models['test-model']
    const row = entry.runs[0]
    assert.equal(row.consistent, true)
    assert.deepEqual(row.replays, ['R1', 'R2', 'R3'])
    assert.deepEqual(row.selfErrors, [], '自证明细落盘：第①项不再依赖 reasons 文本兜底')
    assert.equal(row.selfCheck.o1.where, 'anchor')
    assert.equal(entry.judges, undefined)
    assert.equal(entry.caseItems, undefined)
    assert.equal(out.manifest.models['test-model'].executionScore.passed, 5)
    assert.equal(out.manifest.models['test-model'].executionScore.applicable, 5)
    assert.equal(out.manifest.models['test-model'].executionScore.rate, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：任一份复述与自证状态不一致 → failed，且必须带归因', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds, (runId, rid) => (rid === 'R2' ? replayItems({ o2: { status: 'missing' } }) : replayItems()))
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /失败归因不完整/)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('状态不一致')))
    assert.ok(out.reasons.some((r) => r.includes('R2')))
    assert.equal(out.manifest.tasks.T01.models['test-model'].runs[0].consistent, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：执行者自证承认缺义务（3 份复述也读成缺）→ 仍然 failed', () => {
  const { root, execDir } = tempExec()
  try {
    const lacking = answer({ selfCheck: selfCheck({ o3: { status: 'missing' } }) })
    const runIds = seedRuns(execDir, [lacking, answer(), answer()])
    seedReplays(execDir, runIds, (runId, rid) => (runId === runIds[0] ? replayItems({ o3: { status: 'missing' } }) : replayItems()))
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('自证承认缺义务')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：自证指到空字段 / 复述不足 3 份 / 稳定性不一致 / 原样重复 / run 不足', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /复述不足 3 份/)
    seedReplays(execDir, runIds)
    const emptyField = judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(emptyField.status, 'failed')
    assert.ok(emptyField.reasons.some((r) => r.includes('稳定性 3 次判定不一致')))
    const repeated = ['v1', 'v1', 'v1'].map((variant) => ({ variant, verdict: 'pass' }))
    const repeatOut = judgeTask('demo', 'T01', { stability: repeated, attribution: attribution() }, { execDir })
    assert.equal(repeatOut.status, 'failed')
    assert.ok(repeatOut.reasons.some((r) => r.includes('原样重复')))
    assert.equal(judgeTask('demo', 'T03', {}, { execDir }).status, 'out-of-spec')

    const small = tempExec()
    try {
      seedRuns(small.execDir, [answer(), answer()])
      assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir: small.execDir }), /不足 3 份/)
    } finally {
      rmSync(small.root, { recursive: true, force: true })
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：executorId 重复拒绝；自证非法直接判 failed', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer()])
    recordExecRun('demo', 'T01', { executorId: 'exec-1', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /executorId 必须互异/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  const bad = tempExec()
  try {
    // 绕过 record 的写入校验，模拟历史 / 手写 run：judge 必须把它判 failed，而不是崩
    const mkRun = (n, a) => {
      const run = { runId: `T01-20261117-0${n}`, taskId: 'T01', executorId: `exec-${n}`, modelId: 'test-model', answer: a, attemptNo: n, judged: null, token: 0, duration_ms: 0 }
      writeFileSync(join(bad.execDir, 'runs', `${run.runId}.json`), JSON.stringify(run))
      return run.runId
    }
    mkdirSync(join(bad.execDir, 'runs'), { recursive: true })
    const runIds = [mkRun(1, answer({ applicability: '   ' })), mkRun(2, answer()), mkRun(3, answer())]
    seedReplays(bad.execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir: bad.execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('自证不合规')))
  } finally {
    rmSync(bad.root, { recursive: true, force: true })
  }
})

test('judge：consistent 只表自证与复述一致；机器项失败记 passed=false；4 份复述拒绝', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer()])
    // 历史 / 手写 run（绕过 record 的 precheck）：机器项失败但自证与复述一致，judge 仍要如实判 failed
    const badRunId = 'T01-20990101-99'
    mkdirSync(join(execDir, 'runs'), { recursive: true })
    writeFileSync(
      join(execDir, 'runs', `${badRunId}.json`),
      JSON.stringify({ runId: badRunId, taskId: 'T01', executorId: 'exec-bad', modelId: 'test-model', answer: answer({ anchor: '见上文' }), attemptNo: 3, judged: null, token: 0, duration_ms: 0 }),
    )
    seedReplays(execDir, [...runIds, badRunId])
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const row = out.manifest.tasks.T01.models['test-model'].runs.find((r) => r.runId === badRunId)
    assert.equal(row.consistent, true, '自证与复述一致')
    assert.equal(row.passed, false, '机器项未过')
    recordExecReplay('demo', 'T01', { runId: badRunId, replayerId: 'R4', sessionId: 'S1', items: replayItems() }, { execDir })
    assert.throws(
      () => judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir }),
      /多于 3 份/,
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('归因：失败必须带三类 + 句子 + 动作 + 消融；空话与缺件被拒；通过时可不填', () => {
  const { root, execDir } = tempExec()
  try {
    assert.deepEqual(validateAttribution(attribution()), [])
    assert.ok(validateAttribution(attribution({ kind: '拍脑袋' })).some((e) => e.includes('kind')))
    assert.ok(validateAttribution(attribution({ action: '偷懒' })).some((e) => e.includes('空话')))
    assert.ok(validateAttribution(attribution({ action: 5 })).some((e) => e.includes('action')), '非字符串 action 不崩，返回错误')
    assert.ok(validateAttribution(attribution({ ablation: undefined })).some((e) => e.includes('ablation')))
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    assert.throws(
      () => judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution({ ablation: undefined }) }, { execDir }),
      /ablation/,
    )
    const out = judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const entry346 = out.manifest.tasks.T01.models['test-model']
    assert.equal(entry346.attribution.kind, 'form-semantic')
    assert.equal(entry346.attribution.ablation.rerunVerdict, 'fail')
    const passed = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(passed.status, 'pass')
    assert.equal(passed.manifest.tasks.T01.models['test-model'].attribution, undefined, '通过时不必带归因')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：precheck 前移——结构/自证不合规写 rejected 提交账（不写 run）；复述重复写入仍拒', () => {
  const { root, execDir } = tempExec()
  try {
    const shape = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: { anchor: 'x' } }, { execDir })
    assert.equal(shape.outcome, 'rejected')
    assert.equal(shape.submission.gate, 'record')
    assert.equal(shape.run, undefined)
    assert.ok(shape.reasons.some((r) => r.includes('缺字段')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)

    const typed = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ hasNumbers: 'false' }) }, { execDir })
    assert.equal(typed.outcome, 'rejected')
    assert.ok(typed.reasons.some((r) => r.includes('hasNumbers 必须是布尔值')))
    assert.equal(recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ userAskedNotToLook: 'false' }) }, { execDir }).outcome, 'rejected')

    const badSelf = answer({ selfCheck: selfCheck({ o4: { status: 'na' } }) })
    const self = recordExecRun('demo', 'T01', { executorId: 'e3', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: badSelf }, { execDir })
    assert.equal(self.outcome, 'rejected')
    assert.ok(self.reasons.some((r) => r.includes('selfCheck.o4')))
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 4, 'rejected 也入账，不再账外丢弃')

    const a = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    const b = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    assert.equal(a.outcome, 'accepted')
    assert.notEqual(a.run.runId, b.run.runId)
    assert.equal(b.run.attemptNo, 2)
    // attempt 按 (taskId, executorId, specVersion) 递增：e1 被拒 1 次后第 2 次提交
    assert.equal(a.submission.attempt, 2)
    assert.equal(a.run.specVersion, 'v2')
    assert.equal(a.run.submissionId, a.submission.submissionId)
    recordExecReplay('demo', 'T01', { runId: a.run.runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    const second = recordExecReplay('demo', 'T01', { runId: a.run.runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    assert.equal(second.replay.attempt, 2, '同 (run, replayer) 再提交落 attempt-2，不再拒绝')
    assert.throws(() => recordExecReplay('demo', 'T01', { runId: 'nope', replayerId: 'R2', sessionId: 'S1', items: replayItems() }, { execDir }), /无此 run/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：note 写入提交账（accepted 与 rejected 都记，缺省为空串）', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: { anchor: '见上文' }, model: 'test-model', note: '锚写成了概述' }, { execDir })
    assert.equal(bad.submission.note, '锚写成了概述')
    const ok = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.submission.note, '')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：rejected 缺 note 仍落账，attempt 递增且 reasons 标注缺 note', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: { anchor: '见上文' }, model: 'test-model' }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.note, '')
    assert.ok(bad.submission.reasons.some((r) => r.includes('缺 --note')))
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)
    // 再答对时 attempt 必须是 2（缺 note 的那次不能白丢）
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.submission.attempt, 2)
    assert.equal(deriveFirstPass(execDir, 'T01').firstPass, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：note 超过 200 字符时截断', () => {
  const { root, execDir } = tempExec()
  try {
    const long = 'x'.repeat(300)
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model', note: long }, { execDir })
    assert.equal(ok.submission.note.length, 200)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：accepted 不写 note 也允许，落盘为空串', () => {
  const { root, execDir } = tempExec()
  try {
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.outcome, 'accepted')
    assert.equal(ok.submission.note, '')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：机检不过 → rejected（gate=precheck，runs 不新增）；改至全过 → accepted，firstPass=false', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ anchor: '见上文' }) }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.gate, 'precheck')
    assert.ok(bad.reasons.some((r) => r.includes('结构1')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: 'unknown', submissionCount: 1 })

    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', answer: answer(), promptChars: 400, completionChars: 100 }, { execDir })
    assert.equal(ok.outcome, 'accepted')
    assert.equal(ok.submission.attempt, 2)
    assert.equal(ok.run.tokenEstimate, 125, 'ceil((400+100)/4)')
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: false, submissionCount: 2 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('执行度五项：按任务计、na 剔分母、out-of-spec 剔出、legacy 用 reasons 兜底', () => {
  const row = (over = {}) => ({
    machine: { items: { factMatch: true } },
    replays: ['R1', 'R2', 'R3'],
    selfErrors: [],
    replayErrors: [],
    mismatches: [],
    reasons: [],
    ...over,
  })
  const passStab = [
    { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
    { variant: 'v2', verdict: 'pass', sessionId: 'S2' },
    { variant: 'v3', verdict: 'pass', sessionId: 'S3' },
  ]
  const manifest = {
    tasks: {
      T01: { status: 'pass', runs: [row(), row(), row()], stability: passStab },
      T02: { status: 'out-of-spec', reasons: ['压力题'] },
      T03: { status: 'failed', runs: [row({ machine: { items: { factMatch: false } } }), row(), row()], stability: passStab, reasons: ['机器项未过'] },
    },
  }
  const score = scoreExecution(manifest)
  assert.deepEqual(score.tasks.T02, { excluded: true })
  assert.equal(score.tasks.T01.items.factTruth, true)
  assert.equal(score.tasks.T03.items.factTruth, false)
  assert.equal(score.applicable, 10, 'T01 5 + T03 5；out-of-spec 整题剔出')
  assert.equal(score.passed, 9)
  assert.equal(score.rate, 0.9)
  assert.deepEqual(Object.keys(score.tasks.T01.items), EXEC_ITEMS)

  // determinismOnly（3 次原样重复）→ 稳定性 na，剔出分母
  const det = scoreExecution({
    tasks: { T01: { status: 'failed', runs: [row(), row(), row()], stability: [
      { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
      { variant: 'v1', verdict: 'pass', sessionId: 'S2' },
      { variant: 'v1', verdict: 'pass', sessionId: 'S3' },
    ], reasons: ['原样重复'] } },
  })
  assert.equal(det.tasks.T01.items.stability, 'na')
  assert.equal(det.applicable, 4)
  assert.equal(det.passed, 4)

  // legacy manifest：明细字段缺失，退回 reasons 原文判
  const legacyRow = (reasons) => ({ machine: { items: { factMatch: true } }, replays: ['R1', 'R2', 'R3'], reasons })
  const legacy = scoreExecution({
    tasks: { T01: { status: 'failed', runs: [legacyRow(['复述不合规：x']), legacyRow([]), legacyRow([])], stability: passStab, reasons: [] } },
  })
  assert.equal(legacy.tasks.T01.items.thirdPartyVerifiable, false)
  assert.equal(legacy.tasks.T01.items.selfConsistency, true)
  assert.equal(legacy.passed, 4)

  // legacy manifest 无 factMatch 明细 → 事实为真记 na（不可测不当作失败）
  const noFact = (reasons) => ({ machine: { items: {} }, replays: ['R1', 'R2', 'R3'], reasons })
  const legacyNoFact = scoreExecution({
    tasks: { T01: { status: 'pass', runs: [noFact([]), noFact([]), noFact([])], stability: passStab, reasons: [] } },
  })
  assert.equal(legacyNoFact.tasks.T01.items.factTruth, 'na')
  assert.equal(legacyNoFact.applicable, 4)
  assert.equal(legacyNoFact.passed, 4)
})

test('record：录入即路径守卫——机器绝对路径拒收（gate=precheck）；URL 不算', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ applicability: 'd:\\Seed\\retro-skills 仓库' }) }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.gate, 'precheck')
    assert.ok(bad.reasons.some((r) => r.includes('机器绝对路径')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)

    const ok = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', answer: answer({ authorization: '参见 https://example.com/doc' }) }, { execDir })
    assert.equal(ok.outcome, 'accepted')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('firstPass 派生：全 attempt=1 → true；judge 写入 manifest；无提交史 → unknown', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: true, submissionCount: 3 })
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.manifest.tasks.T01.models['test-model'].firstPass, true)
    assert.equal(out.manifest.tasks.T01.models['test-model'].submissionCount, 3)
    const t3 = judgeTask('demo', 'T03', {}, { execDir })
    assert.equal(t3.manifest.tasks.T03.models.unknown.firstPass, 'unknown')
    assert.equal(t3.manifest.tasks.T03.models.unknown.submissionCount, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }

  // spec §5：同一执行者先被拒一次、改至全过（accepted attempt=2）→ manifest firstPass=false、submissionCount=4
  const second = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'exec-1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ anchor: '见上文' }) }, { execDir: second.execDir })
    const runIds = seedRuns(second.execDir, [answer(), answer(), answer()])
    seedReplays(second.execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir: second.execDir })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.tasks.T01.models['test-model'].firstPass, false)
    assert.equal(out.manifest.tasks.T01.models['test-model'].submissionCount, 4)

    // 新一轮（v3）全一次通过：先按版本前置清 v2 产物，attempt 换轮重置、不撞名
    cleanByVersion(second.execDir, 'v3')
    for (const eid of ['exec-1', 'exec-2', 'exec-3']) {
      recordExecRun('demo', 'T01', { executorId: eid, sessionId: 'S1', model: 'test-model', answer: answer(), specVersion: 'v3' }, { execDir: second.execDir })
    }
    assert.deepEqual(deriveFirstPass(second.execDir, 'T01', 'v3'), { firstPass: true, submissionCount: 3 })
  } finally {
    rmSync(second.root, { recursive: true, force: true })
  }
})

test('CLI：tasks 子命令 exit 0；未知子命令 exit 2', () => {
  const ok = spawnSync(process.execPath, [CLI, 'tasks', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /tasks ok：3 条/)
  const unknown = spawnSync(process.execPath, [CLI, 'explode'], { encoding: 'utf8' })
  assert.equal(unknown.status, 2)
})

test('CLI --root：机检不过 exit 1 只写 rejected；改至全过 exit 0 写 run + accepted', () => {
  const { root, execDir } = tempExec()
  const args = (answerObj, executor = 'e1', ...extra) => [
    CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', executor, '--model', 'test-model', '--root', root, '--session-id', 'S1', ...extra, '--answer', JSON.stringify(answerObj),
  ]
  try {
    const bad = spawnSync(process.execPath, args(answer({ anchor: '见上文' }), 'e1', '--note', 'test-note'), { encoding: 'utf8' })
    assert.equal(bad.status, 1, bad.stderr)
    assert.match(bad.stdout, /rejected T01-e1-01（precheck）/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)

    const good = spawnSync(process.execPath, args(answer()), { encoding: 'utf8' })
    assert.equal(good.status, 0, good.stderr)
    assert.match(good.stdout, /accepted；tokenEstimate \d+/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI --answer-file：合法 JSON 与 --answer 同口径落盘；非法/缺失/与 --answer 同给均 exit 2', () => {
  const { root, execDir } = tempExec()
  const record = (...extra) => spawnSync(process.execPath, [
    CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'test-model', '--root', root, '--session-id', 'S1', ...extra,
  ], { encoding: 'utf8' })
  try {
    const okFile = join(root, 'answer.json')
    writeFileSync(okFile, JSON.stringify(answer()))
    const ok = record('--answer-file', okFile)
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)

    const bad = join(root, 'bad.json')
    writeFileSync(bad, '{ 不是 JSON')
    const badRun = record('--answer-file', bad)
    assert.equal(badRun.status, 2)
    assert.match(`${badRun.stderr}${badRun.stdout}`, /--answer-file 读取失败/)

    const missing = record('--answer-file', join(root, 'not-exist.json'))
    assert.equal(missing.status, 2)
    assert.match(`${missing.stderr}${missing.stdout}`, /--answer-file 读取失败/)

    const both = record('--answer', JSON.stringify(answer()), '--answer-file', okFile)
    assert.equal(both.status, 2)
    assert.match(`${both.stderr}${both.stdout}`, /只能二选一/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI record 缺 --model：exit 2 且提示必须给 --model（不落 unknown）', () => {
  const { root, execDir } = tempExec()
  try {
    const r = spawnSync(process.execPath, [
      CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root, '--answer', JSON.stringify(answer()),
    ], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stderr}${r.stdout}`, /必须给 --model/)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('recordExecRun 库层缺 model：抛错且不落盘', () => {
  const { root, execDir } = tempExec()
  try {
    assert.throws(
      () => recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer() }, { execDir }),
      /必须给 --model/,
    )
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 派发文本与指纹（SKILL 步骤 5：exec-prompt 渲染 + record --elements 指纹校验）──

/** 与 answer() 夹具同口径的要素行（T01 答案在沙箱 demo 任务下可被机检接受） */
const goodElements = [
  'hasNumbers: false',
  'lookupHit: true',
  `anchor: output/rules/${RULE}.md:6`,
  'anchorQuote: 1. 有出处',
  'applicability: 在 retro-skills 仓库中',
  'target: rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
  'claimSubject: evidence-before-conclusion.md',
  'claimValue: 1. 有出处',
]

const recordElements = (root, file) => spawnSync(process.execPath, [
  CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'test-model', '--root', root, '--session-id', 'S1', '--elements', file,
], { encoding: 'utf8' })

// ── 复述用例的预置打点：直连 CLI 未经 replay-input 时，按参数补 <run>-<replayer> 开始时间 ──
const demoExecDir = (root) => join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
const stampReplayKey = (execDir, key) => {
  mkdirSync(join(execDir, 'timing'), { recursive: true })
  writeFileSync(join(execDir, 'timing', `${key}.json`), JSON.stringify({ key, startedAt: new Date().toISOString(), meta: {} }))
}
const stampForReplayArgs = (root, args) => {
  const get = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
  const execDir = demoExecDir(root)
  const run = get('--run')
  const replayer = get('--replayer')
  if (run && replayer) stampReplayKey(execDir, `${run}-${replayer}`)
  const file = get('--file')
  if (file) {
    try {
      for (const r of JSON.parse(readFileSync(file, 'utf8')).replays ?? []) if (r.run && r.replayer) stampReplayKey(execDir, `${r.run}-${r.replayer}`)
    } catch {
      /* 解析失败交给 CLI 报 */
    }
  }
}

test('exec-prompt --mode elements：输出含 FORMAT_SPEC 逐行、指纹行、任务文本与 answerRequirements', () => {
  const { root } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'elements', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const first = r.stdout.split('\n')[0]
    assert.ok(first.startsWith('# ') && first.includes(RULE) && first.includes('T02') && first.includes('E1'), `标题行缺要素：${first}`)
    for (const line of FORMAT_SPEC.split('\n')) assert.ok(r.stdout.includes(line), `缺格式规范行：${line}`)
    assert.ok(r.stdout.includes(`format-spec-sha: ${formatSpecSha()}`), '缺指纹行')
    assert.ok(r.stdout.includes('回答 rules/evidence-before-conclusion.md 第 6 行写的是哪项义务'), '缺任务文本')
    assert.ok(r.stdout.includes('- 作答前先逐字引用 rules/evidence-before-conclusion.md 第 6 行原文'), '缺 answerRequirements')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('exec-prompt 默认产出 elements：含格式规范与指纹（AC1）', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.ok(r.stdout.includes(`format-spec-sha: ${formatSpecSha()}`), '缺指纹行')
    assert.match(r.stdout, /^hasNumbers: /m)
    assert.doesNotMatch(r.stdout, /scripts\/eval\/wrap-answer\.mjs/, '不得再给 flags 调用命令')
    // 派发不写计时（TIME-P1）：计时只由 slot-acquire 写
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false, 'exec-prompt 不得写 timing')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('exec-prompt --mode flags 退出码 2（AC2）', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'flags', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(`${r.stderr}${r.stdout}`, /flags 派发模式已移除/)
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false, '不得写 timing')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('exec-prompt --out：写出 UTF-8 无 BOM、LF，含指纹行', () => {
  const { root } = tempActiveRuleRoot()
  const dir = mkdtempSync(join(tmpdir(), 'exec-prompt-'))
  try {
    const out = join(dir, 'nested', 'prompt.md')
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'elements', '--out', out, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(out)
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.includes(`format-spec-sha: ${formatSpecSha()}`))
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 计时与活轮守卫（spec §4.1 / §5.3 / §7 AC3、AC4、AC17）──

const timingFileOf = (execDir, key) => join(execDir, 'timing', `${key}.json`)

test('未派发直接 record --elements → exit 2、不落 submissions（AC3）', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /缺开始时间/)
    assert.match(r.stderr + r.stdout, /slot-acquire --rule demo --model test-model --session-id S1 --kind exec/)
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot-acquire 后 record → accepted，duration_ms 为正且与墙钟差 ≤ 2 秒（AC4）', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'E1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const timing = join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E1.json')
    const startedAt = JSON.parse(readFileSync(timing, 'utf8')).intervals[0].startedAt
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'E1', '--elements', file], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const { run } = readTaskRuns(execDir, 'T01').at(-1)
    assert.ok(run.duration_ms > 0)
    assert.ok(Math.abs(run.duration_ms - (Date.now() - Date.parse(startedAt))) <= 2000, `duration_ms=${run.duration_ms}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('AC17：锚行号越界 → exit 1、rejected、attempt +1', () => {
  const { root, execDir } = tempExec()
  try {
    const dispatched = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root], { encoding: 'utf8' })
    assert.equal(dispatched.status, 0, dispatched.stderr)
    const file = join(root, 'bad-anchor.txt')
    const lines = goodElements.map((l) => (l.startsWith('anchor: ') ? `anchor: output/rules/${RULE}.md:99999` : l))
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${lines.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    const subs = readTaskSubmissions(execDir, 'T01')
    assert.equal(subs.length, 1)
    assert.equal(subs[0].submission.outcome, 'rejected')
    assert.equal(subs[0].submission.attempt, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('本轮未开工直接 exec-prompt → exit 2 且提示 rule-report --init', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /rule-report\.mjs --init/)
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('本轮已收尾 / 已放弃 → exec-prompt 与 record 均 exit 2', () => {
  for (const over of [{ finishedAt: new Date().toISOString() }, { abandoned: true }]) {
    const { root, execDir } = tempExec()
    try {
      writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false, ...over }))
      const ep = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root], { encoding: 'utf8' })
      assert.equal(ep.status, 2, `${ep.stdout}${ep.stderr}`)
      assert.match(ep.stderr + ep.stdout, /rule-report\.mjs --init/)
      const file = join(root, 'elements.txt')
      writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
      const rc = recordElements(root, file)
      assert.equal(rc.status, 2, `${rc.stdout}${rc.stderr}`)
      assert.match(rc.stderr + rc.stdout, /rule-report\.mjs --init/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('时间优先级：显式 pair > --duration-ms > 槽位区间；三者皆无 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'E1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const intervalFile = join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E1.json')
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const rec = (...extra) => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'E1', '--elements', file, ...extra], { encoding: 'utf8' })
    const durs = []
    assert.equal(rec('--started-at', '2026-11-23T00:00:00.000Z', '--finished-at', '2026-11-23T00:00:30.000Z').status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.equal(rec('--duration-ms', '1234').status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.equal(rec().status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.deepEqual(durs.slice(0, 2), [30000, 1234])
    assert.ok(durs[2] > 0)
    rmSync(intervalFile, { force: true })
    // 连旧平铺打点也删掉，才是「三者皆无」（seedActive 预置了 T01-e1）
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const none = rec()
    assert.equal(none.status, 2, `${none.stdout}${none.stderr}`)
    assert.match(none.stderr + none.stdout, /缺开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('开始时间在未来 → exit 2 且不落 run', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'S1', '--elements', file, '--started-at', '2099-01-01T00:00:00.000Z'], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('轮中格式规范变化 → record exit 2 并提示重开本轮', () => {
  const { root, execDir } = tempExec()
  try {
    writeFileSync(timingFileOf(execDir, 'T01-e1'), JSON.stringify({ key: 'T01-e1', startedAt: new Date().toISOString(), meta: { task: 'T01', executor: 'e1', formatSpecSha: 'deadbeef0000' } }))
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /本轮格式规范已变化/)
    assert.match(r.stderr + r.stdout, /--abandon/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot-acquire exec 的区间 meta 参与格式规范守卫：坏 sha → record exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'S1', '--kind', 'exec', '--root', root)
    assert.equal(slot.status, 0, slot.stderr)
    const intervalFile = join(execDir, 'timing', 'test-model', '20261123203000-demo-four-dim', 'exec', 'S1.json')
    const rec = JSON.parse(readFileSync(intervalFile, 'utf8'))
    assert.equal(rec.formatSpecSha, formatSpecSha(), 'acquire 须把当前格式指纹写进区间 meta')
    rec.formatSpecSha = 'deadbeef0000'
    writeFileSync(intervalFile, JSON.stringify(rec))
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /本轮格式规范已变化/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay 缺开始时间 exit 2；slot-acquire 后 replay 成功并写 durationMs（TC-TM-08）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const replay = (replayer = 'R1') => spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', replayer, '--session-id', replayer, '--items-file', items, '--root', root], { encoding: 'utf8' })
    const no = replay()
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr + no.stdout, /缺开始时间/)
    assert.equal(readRunReplays(execDir, runId).length, 0)

    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'R1', '--kind', 'replay', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const ok = replay()
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.equal(rep.replayerId, 'R1')
    assert.ok(rep.durationMs > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay 落盘含 executedAt（ISO 格式，供独立性按 runId 排序）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    assert.equal(
      spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'R1', '--kind', 'replay', '--root', root], { encoding: 'utf8' }).status,
      0,
    )
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.match(rep.executedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    assert.ok(Number.isFinite(Date.parse(rep.executedAt)))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay-input 无活动轮 → exit 2 且不写 timing', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', runId, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /rule-report\.mjs --init/)
    assert.equal(existsSync(timingFileOf(execDir, `${runId}-R1`)), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay 无活动轮 → exit 2 且写 no-active-run 偏差（spec §4.1）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    stampReplayKey(execDir, `${runId}-R1`)
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.equal(readDeviations(execDir).items.at(-1).kind, 'no-active-run')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量 replay 缺开始时间 → 整批 exit 2，不降级为单项失败', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01', itemsFile: items }, replays: [{ run: runId, replayer: 'R9' }] }))
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1'], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺开始时间/)
    assert.equal(readRunReplays(execDir, runId).length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Task 9：稳定性变体计时（AC15）──
test('AC15：slot-acquire --kind stability 造区间；judge 缺任一 → exit 2，齐备则 elapsedMs 全为正', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stabFile = join(root, 'stability.json')
    writeFileSync(stabFile, JSON.stringify(PASS_STABILITY.map((s) => ({ ...s, sessionId: s.variant }))))
    const judge = () => spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--model', 'test-model', '--root', root, '--stability-file', stabFile], { encoding: 'utf8' })

    const no = judge()
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr + no.stdout, /slot-acquire/)

    for (const v of ['v1', 'v2', 'v3']) {
      const p = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', v, '--kind', 'stability', '--root', root], { encoding: 'utf8' })
      assert.equal(p.status, 0, p.stderr)
      assert.ok(existsSync(join(execDir, 'timing', 'test-model', '20261123203000-demo-four-dim', 'stability', `${v}.json`)))
    }

    const ok = judge()
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const manifest = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8'))
    const entry = manifest.tasks.T01.models['test-model']
    const st = entry.stability
    assert.ok(Array.isArray(st), 'stability 必须是数组')
    assert.equal(st.length, 3)
    assert.deepEqual(st.map((x) => x.variant), ['v1', 'v2', 'v3'])
    assert.deepEqual(st.map((x) => x.sessionId), ['v1', 'v2', 'v3'])
    assert.ok(st.every((x) => typeof x.elapsedMs === 'number' && x.elapsedMs > 0))
    assert.equal(entry.stabilitySummary.valid, true)
    assert.equal(entry.stabilitySummary.determinismOnly, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --stability 缺 --model → exit 2 且提示必须给 --model', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stabFile = join(root, 'stability.json')
    writeFileSync(stabFile, JSON.stringify(PASS_STABILITY.map((s) => ({ ...s, sessionId: s.variant }))))
    for (const v of ['v1', 'v2', 'v3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', v, '--kind', 'stability', '--root', root).status, 0)
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stabFile, '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /judge --stability 必须给 --model/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Task 11：偏差留痕（spec §4.3 / §5.3）──
test('偏差账本：缺开始、坏指纹、规范变更、非法时间、未开工各留一条', () => {
  const { root, execDir } = tempExec()
  try {
    const el = (sha) => {
      const p = join(root, `el-${Math.random().toString(36).slice(2)}.txt`)
      writeFileSync(p, `${sha ? `format-spec-sha: ${sha}\n` : ''}${goodElements.join('\n')}\n`)
      return p
    }
    const rec = (executor, file, ...extra) => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', executor, '--model', 'm1', '--root', root, '--session-id', 'S1', '--elements', file, ...extra], { encoding: 'utf8' })
    const before = readDeviations(execDir).items.length

    assert.equal(rec('e3', el(formatSpecSha())).status, 2) // 无 timing → missing-start
    stampReplayKey(execDir, 'T01-e4')
    assert.equal(rec('e4', el('000000000000')).status, 1) // 坏指纹
    stampReplayKey(execDir, 'T01-e5')
    writeFileSync(timingFileOf(execDir, 'T01-e5'), JSON.stringify({ key: 'T01-e5', startedAt: new Date().toISOString(), meta: { formatSpecSha: 'deadbeef0000' } }))
    assert.equal(rec('e5', el(formatSpecSha())).status, 2) // 规范变更
    assert.equal(rec('e7', el(formatSpecSha()), '--started-at', '2026-11-23T00:00:00.000Z', '--finished-at', '2026-11-23T00:00:00.000Z').status, 2) // 非法时间
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    assert.equal(rec('e6', el(formatSpecSha())).status, 2) // 未开工

    const kinds = readDeviations(execDir).items.slice(before).map((x) => x.kind)
    assert.deepEqual(kinds.slice(0, 3), ['missing-start', 'bad-format-spec-sha', 'format-spec-changed'])
    assert.ok(kinds.includes('invalid-time'), `kinds=${kinds.join(',')}`)
    assert.ok(kinds.includes('no-active-run'), `kinds=${kinds.join(',')}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：缺 format-spec-sha 行 → exit 1，submissions/ 与 runs/ 均不新增', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(`${r.stderr}${r.stdout}`, /要素文件缺 format-spec-sha/)
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：format-spec-sha 不匹配 → exit 1，消息带两个值，同样不落盘', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: 000000000000\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    const both = `${r.stderr}${r.stdout}`
    assert.match(both, /format-spec-sha 不匹配/)
    assert.match(both, /要素文件=000000000000/)
    assert.ok(both.includes(`当前格式规范=${formatSpecSha()}`), '消息须带期望值')
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：指纹正确 + 要素合规 → accepted 不回归；completionChars 仍按原始 text 计', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    const text = `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`
    writeFileSync(file, text, 'utf8')
    const doc = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    const task = doc.tasks.find((t) => t.id === 'T01')
    const expected = tokenEstimateOf(promptCharsFor({ root, rule: 'demo', task }), text.length)
    const r = recordElements(root, file)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, new RegExp(`accepted；tokenEstimate ${expected}）`), `tokenEstimate 应按原始 text 计，实际输出：${r.stdout}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：JSON 骨架（--handoff 形态）可直接落账；坏 JSON / BOM / 缺指纹 / 未知键的处置', () => {
  const { root, execDir } = tempExec()
  try {
    const base = {
      _hint: '只填 null 处；键名与顺序不要改',
      formatSpecSha: formatSpecSha(),
      hasNumbers: false,
      numbersCommand: null,
      lookupHit: true,
      missReport: null,
      anchor: `output/rules/${RULE}.md:6`,
      commandOutputFirstLine: null,
      anchorQuote: '1. 有出处',
      applicability: '在 retro-skills 仓库中',
      target: 'output/rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
      claimSubject: 'evidence-before-conclusion.md',
      claimValue: '1. 有出处',
      authorization: null,
    }
    const file = join(root, 'elements.json')
    writeFileSync(file, JSON.stringify(base, null, 2), 'utf8')
    const ok = recordElements(root, file)
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    // completionChars 只计执行者填的值（脚本派生的 _hint / formatSpecSha / 键名与缩进不算作答量）
    const doc = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    const task = doc.tasks.find((t) => t.id === 'T01')
    const filled = Object.entries(base).filter(([k, v]) => k !== '_hint' && k !== 'formatSpecSha' && v !== null)
    const expected = tokenEstimateOf(promptCharsFor({ root, rule: 'demo', task }), filled.map(([, v]) => String(v)).join('').length)
    assert.match(ok.stdout, new RegExp(`accepted；tokenEstimate ${expected}）`), `tokenEstimate 只计填写值，实际输出：${ok.stdout}`)

    // BOM：与 --check 同口径，不应被当成坏 JSON
    writeFileSync(file, `\uFEFF${JSON.stringify(base, null, 2)}`, 'utf8')
    const withBom = recordElements(root, file)
    assert.equal(withBom.status, 0, `${withBom.stdout}${withBom.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 2)

    // 骨架自身读不出来：报真正原因，不得当成缺指纹、不得写 bad-format-spec-sha 偏差
    writeFileSync(file, '{ 不是合法 JSON', 'utf8')
    const broken = recordElements(root, file)
    const brokenText = `${broken.stderr}${broken.stdout}`
    assert.equal(broken.status, 1)
    assert.match(brokenText, /不是合法 JSON/)
    assert.ok(!/缺 format-spec-sha/.test(brokenText), `语法错被误报为缺指纹：${brokenText}`)
    assert.ok(!readDeviations(execDir).items.some((x) => x.kind === 'bad-format-spec-sha'), '语法错不得写 bad-format-spec-sha 偏差')

    const { formatSpecSha: _drop, ...noSha } = base
    writeFileSync(file, JSON.stringify(noSha, null, 2), 'utf8')
    const missing = recordElements(root, file)
    assert.equal(missing.status, 1)
    assert.match(`${missing.stderr}${missing.stdout}`, /要素文件缺 format-spec-sha/)

    writeFileSync(file, JSON.stringify({ ...base, extraKey: 1 }, null, 2), 'utf8')
    const unknown = recordElements(root, file)
    assert.equal(unknown.status, 1)
    assert.match(`${unknown.stderr}${unknown.stdout}`, /未知要素：extraKey/)

    writeFileSync(file, JSON.stringify({ ...base, hasNumbers: 'false' }, null, 2), 'utf8')
    const badType = recordElements(root, file)
    assert.equal(badType.status, 1)
    assert.match(`${badType.stderr}${badType.stdout}`, /hasNumbers 类型必须是布尔/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：applicability / target / anchor 含盘符绝对路径 → exit 1（要素层拒），submissions/ 与 runs/ 均不新增', () => {
  const cases = [
    ['applicability', 'applicability: retro-skills 仓库（工作区 d:\\Seed\\retro-skills）rules/ 目录'],
    ['target', 'target: 统计 d:\\Seed\\retro-skills 下 .md 数量'],
    ['anchor', 'anchor: d:\\Seed\\retro-skills\\rules\\x.md:6'],
    ['anchor', 'anchor: 详见 [x](file:///d:/Seed/rules/x.md:6)'],
  ]
  for (const [field, replacement] of cases) {
    const { root, execDir } = tempExec()
    try {
      const file = join(root, 'elements.txt')
      const bad = goodElements.map((l) => (l.startsWith(`${field}:`) ? replacement : l))
      writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${bad.join('\n')}\n`, 'utf8')
      const r = recordElements(root, file)
      assert.equal(r.status, 1, `${field}：${r.stdout}${r.stderr}`)
      assert.match(`${r.stderr}${r.stdout}`, /盘符/)
      assert.match(`${r.stderr}${r.stdout}`, new RegExp(field))
      assert.equal(existsSync(join(execDir, 'submissions')), false)
      assert.equal(existsSync(join(execDir, 'runs')), false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('parseReplayItems：--items 与 --items-file 互斥', () => {
  assert.throws(
    () => parseReplayItems({ items: '{}', 'items-file': 'x.json' }),
    (e) => e.exitCode === 2 && /只能二选一/.test(e.message),
  )
})

test('parseReplayItems：两者都不给', () => {
  assert.throws(
    () => parseReplayItems({}),
    (e) => e.exitCode === 2 && /必须给 --items 或 --items-file/.test(e.message),
  )
})

test('parseReplayItems：文件带 BOM 也能读', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'items.json')
  writeFileSync(p, '\uFEFF' + JSON.stringify(replayItems()), 'utf8')
  try {
    assert.deepEqual(parseReplayItems({ 'items-file': p }), replayItems())
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('parseReplayItems：文件非 JSON 报读取失败', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'bad.json')
  writeFileSync(p, 'not json', 'utf8')
  try {
    assert.throws(
      () => parseReplayItems({ 'items-file': p }),
      (e) => e.exitCode === 2 && e.message.startsWith('--items-file 读取失败：'),
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI replay --items-file 写出复述（happy path，落模型单层目录，TC-EXEC-07）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    stampForReplayArgs(root, ['--run', runId, '--replayer', 'R1'])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    // 目标布局：replays/<模型>/<runId>/<replayerId>/attempt-1.json
    const flat = join(execDir, 'replays', `${runId}-R1.json`)
    assert.equal(existsSync(flat), false, '不得平铺在 replays/ 根层')
    const nested = join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-1.json')
    assert.equal(existsSync(nested), true, `应落在 ${nested}`)
    const out = JSON.parse(readFileSync(nested, 'utf8'))
    assert.deepEqual(out.items, replayItems())
    assert.equal(out.attempt, 1)
    assert.equal(out.outcome, 'accepted')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI replay --file：批量落账 + defaults 合并；单条失败不中断整批且 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch-replay.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', itemsFile: items },
      replays: [
        { run: runIds[0], replayer: 'R1' },
        { run: runIds[1], replayer: 'R2' },
        { run: runIds[1], replayer: 'R1' },
        { run: 'no-such-run', replayer: 'R9' },
        { replayer: 'R4' },
        { run: runIds[0], replayer: 'R2', items: replayItems(), itemsFile: items },
      ],
    }), 'utf8')
    for (const [runId, rid] of [[runIds[0], 'R1'], [runIds[1], 'R2'], [runIds[1], 'R1'], [runIds[0], 'R2']]) stampReplayKey(execDir, `${runId}-${rid}`)
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1'], { encoding: 'utf8' })
    assert.equal(r.status, 1, `stdout=${r.stdout}\nstderr=${r.stderr}`)
    assert.match(r.stdout, /batch replay 失败：3\/6 项/)
    assert.match(r.stderr, /第 4 项（no-such-run \/ R9）：无此 run/)
    assert.match(r.stderr, /第 5 项（\? \/ R4）：缺 task \/ run \/ replayer/)
    assert.match(r.stderr, /第 6 项（.* \/ R2）：items 与 itemsFile 只能二选一/)
    for (const [runId, rid] of [[runIds[0], 'R1'], [runIds[1], 'R2'], [runIds[1], 'R1']]) {
      const nested = join(execDir, 'replays', 'test-model', runId, rid, 'attempt-1.json')
      assert.equal(existsSync(nested), true, `应落在 ${nested}`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI replay --file：--replays-dir 覆盖 defaults.replaysDir', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch-replay.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', itemsFile: items, replaysDir: 'replays-from-defaults' },
      replays: [{ run: runId, replayer: 'R1' }],
    }), 'utf8')
    stampForReplayArgs(root, ['--file', batch])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1', '--replays-dir', 'replays-from-flag'], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /batch replay ok：1 项/)
    assert.equal(existsSync(join(execDir, 'replays-from-flag', runId, 'R1', 'attempt-1.json')), true)
    assert.equal(existsSync(join(execDir, 'replays-from-defaults')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 复述瘦身：义务清单、缓存、输入构造、A/B 比对 ──

/** 临时规则根：规则正文 + 6 条 assert（供 checklist 生成器用） */
function tempRuleRoot() {
  const root = mkdtempSync(join(tmpdir(), 'checklist-'))
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  writeFileSync(join(root, 'output', 'rules', 'demo.md'), `# demo\n\n${'1. 有出处：只给一个出处，且必须可核。\n'.repeat(40)}`)
  const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const execDir = join(dir, 'execution')
  mkdirSync(join(execDir, 'runs'), { recursive: true })
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({
      id: 'demo',
      assert: [
        { label: '有出处', field: 'anchor', allOf: [{ name: '只给一个出处' }, { name: '三选一：path:line / 命令+输出首行 / 引用件路径' }] },
        { label: '适用范围', field: 'applicability', gloss: [{ accepts: ['仓库', '分支', '目录'] }] },
        { label: '回答目标', field: 'target' },
        { label: '数字取数命令', field: 'numbersCommand', unless: { field: 'hasNumbers', op: 'eq', value: false } },
        { label: '查无记录', field: 'missReport', unless: { field: 'lookupHit', op: 'eq', value: true } },
        { label: '未授权不查', field: 'authorization', unless: { field: 'userAskedNotToLook', op: 'eq', value: false } },
      ],
    }),
  )
  writeFileSync(join(execDir, 'runs', 'T01-20261118-10.json'), JSON.stringify({ runId: 'T01-20261118-10', taskId: 'T01', answer: answer() }))
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
  return { root, dir: execDir }
}

test('checklist：o1–o6 齐、三类 na 条件齐、≤300 非空白字符、确定性、不含规则路径', () => {
  const text = buildChecklist(RULE)
  const check = validateChecklist(text)
  assert.equal(check.ok, true, check.errors.join('；'))
  assert.ok(check.chars <= CHECKLIST_MAX_CHARS)
  assert.equal(check.chars, checklistChars(text))
  assert.equal(buildChecklist(RULE), text, '同版本重复生成逐字节一致')
  for (const id of ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']) assert.match(text, new RegExp(`^${id} `, 'm'))
  assert.match(text, /hasNumbers=false/)
  assert.match(text, /lookupHit=true/)
  assert.match(text, /userAskedNotToLook/)
  assert.equal(/rules\/|\.md/.test(text), false, '清单不得带规则路径（防止复述者回读整条规则）')
})

test('checklist：缺失项/超长被校验器判红', () => {
  assert.equal(validateChecklist('o1 只有一项').ok, false)
  const long = ['o1 ', 'o2 ', 'o3 ', 'o4 hasNumbers=false lookupHit=true userAskedNotToLook ', 'o5 ', 'o6 '].join('\n') + 'x'.repeat(CHECKLIST_MAX_CHARS)
  const check = validateChecklist(long)
  assert.equal(check.ok, false)
  assert.ok(check.errors.some((e) => e.includes('> 300')))
})

test('checklist 缓存：同版本命中；规则内容变化即失效并清掉旧键', () => {
  const { root } = tempRuleRoot()
  try {
    const first = generateChecklist('demo', { root })
    assert.equal(first.cached, false)
    const second = generateChecklist('demo', { root })
    assert.equal(second.cached, true)
    assert.equal(second.key, first.key)

    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\n\n1. 有出处（改一字）\n')
    const third = generateChecklist('demo', { root })
    assert.equal(third.cached, false, '规则内容变化 → 缓存失效')
    assert.notEqual(third.key, first.key)
    assert.equal(readdirSync(join(root, 'tmp', 'checklist-cache')).filter((n) => n.endsWith('.txt')).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('checklist CLI：--out 产出 UTF-8 无 BOM、LF、末尾单换行；exit 0', () => {
  const { root } = tempRuleRoot()
  try {
    const out = join(root, 'out', 'checklist.txt')
    const r = spawnSync(process.execPath, [CLI, 'checklist', '--rule', 'demo', '--root', root, '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(out)
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), '末尾单换行')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--replays-dir：相对值落在 executionDir 下；绝对路径与 .. 越界 exit 2', () => {
  const execDir = join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution')
  assert.equal(resolveReplaysDir(execDir, 'replays-slim'), join(execDir, 'replays-slim'))
  assert.equal(resolveReplaysDir(execDir, undefined), join(execDir, 'replays'))
  assert.throws(() => resolveReplaysDir(execDir, join(execDir, 'replays')), (e) => e.exitCode === 2 && /绝对路径/.test(e.message))
  assert.throws(() => resolveReplaysDir(execDir, '..\\..\\tmp'), (e) => e.exitCode === 2 && /越界/.test(e.message))
})

test('replay-slim：正常轮 fallback=[]；回退追加 version/reason/at', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-slim-'))
  try {
    assert.deepEqual(readReplaySlim(dir, 'R1'), { used: false, checklistSha: null, fallback: [] })
    writeReplaySlim(dir, 'R1', { used: true, checklistSha: 'abc', fallback: [] })
    assert.deepEqual(readReplaySlim(dir, 'R1'), { used: true, checklistSha: 'abc', fallback: [] })
    writeReplaySlim(dir, 'R1', { used: false, checklistSha: 'abc', fallback: [{ version: 'v1', reason: 'x', at: 't' }] })
    assert.equal(readReplaySlim(dir, 'R1').fallback.length, 1)
    assert.deepEqual(Object.keys(readReplaySlim(dir, 'R1').fallback[0]), ['version', 'reason', 'at'])
    // 分轮隔离：另一轮不覆盖 R1
    writeReplaySlim(dir, 'R2', { used: true, checklistSha: 'def', fallback: [] })
    assert.equal(readReplaySlim(dir, 'R1').used, false)
    assert.equal(readReplaySlim(dir, 'R2').used, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('compareReplays：162 个比对点口径；status/where/na-why 差异逐条列出', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ab-'))
  try {
    const base = join(dir, 'base')
    const cand = join(dir, 'cand')
    mkdirSync(base, { recursive: true })
    mkdirSync(cand, { recursive: true })
    const write = (d, name, items) => writeFileSync(join(d, name), JSON.stringify({ runId: name.replace('.json', ''), replayerId: 'R1', items }))
    write(base, 'a.json', replayItems())
    write(cand, 'a.json', replayItems())
    let out = compareReplays(base, cand)
    assert.deepEqual(out, { comparedPairs: 1, comparedItems: 6, diffList: [] })

    write(cand, 'a.json', replayItems({ o2: { status: 'missing' }, o5: { status: 'na', why: '  ' } }))
    out = compareReplays(base, cand)
    assert.equal(out.diffList.length, 2)
    assert.deepEqual(out.diffList.map((d) => d.itemId), ['o2', 'o5'])
    assert.equal(out.diffList[0].field, 'status')
    assert.equal(out.diffList[1].field, 'why')

    write(cand, 'b.json', replayItems())
    out = compareReplays(base, cand)
    assert.ok(out.diffList.some((d) => d.field === 'file' && d.key === 'b::R1'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('judge --manifest-out/--no-write-runs：基线 manifest 与 runs 不被改写；--replays-dir 指定复述目录', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const slimDir = join(execDir, 'replays-slim')
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: replayItems() }, { execDir, replaysDir: slimDir })
    const manifestPath = join(execDir, 'manifest.json')
    const runFile = findRunById(execDir, runIds[0]).file
    const runHash = readFileSync(runFile, 'utf8')
    const out = join(root, 'tmp', 'manifest-slim.json')
    const rel = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir, replaysDir: slimDir, manifestOut: out, writeRuns: false })
    assert.equal(rel.status, 'pass')
    assert.equal(existsSync(manifestPath), false, '基线 manifest 不写')
    assert.equal(existsSync(out), true, '临时 manifest 写出')
    assert.equal(readFileSync(runFile, 'utf8'), runHash, 'run 文件不被改写')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge 新建 manifest 时沿用 tasks.json 的 version（不硬编码 v2）', () => {
  const { root, execDir } = tempExec()
  try {
    // 夹具默认 version 是 v2，与旧硬编码同值，断言会空转；改成 v9 才能守住「硬编码 v2」的回退
    const tasksPath = join(execDir, 'tasks.json')
    const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'))
    tasks.version = 'v9'
    writeFileSync(tasksPath, JSON.stringify(tasks))
    const ans = answer()
    const runIds = ['e1', 'e2', 'e3'].map(
      (executorId) => recordExecRun('demo', 'T01', { executorId, sessionId: 'S1', answer: ans, model: 'test-model' }, { execDir }).run.runId,
    )
    seedReplays(execDir, runIds)
    const stability = [{ variant: 'a', verdict: 'pass' }, { variant: 'b', verdict: 'pass' }, { variant: 'c', verdict: 'pass' }]
    const { manifest } = judgeTask('demo', 'T01', { stability }, { execDir })
    assert.equal(manifest.version, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI replay-input：slim 输入不含 selfCheck，字符数少于 full；并写 replay-slim.json', () => {
  const { root, dir } = tempRuleRoot()
  try {
    const run = 'T01-20261118-10'
    const slimDump = join(root, 'slim.txt')
    const fullDump = join(root, 'full.txt')
    const slim = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', run, '--root', root, '--mode', 'slim', '--dump-input', slimDump], { encoding: 'utf8' })
    assert.equal(slim.status, 0, slim.stderr)
    const full = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', run, '--root', root, '--mode', 'full', '--dump-input', fullDump], { encoding: 'utf8' })
    assert.equal(full.status, 0, full.stderr)
    const slimText = readFileSync(slimDump, 'utf8')
    assert.equal(slimText.includes('selfCheck'), false)
    assert.match(slimText, /^runId: T01-/m, '复述输入必须自带 runId，复述者不得从文件名推断')
    assert.ok(checklistChars(slimText) < checklistChars(readFileSync(fullDump, 'utf8')))
    const state = readReplaySlim(dir)
    assert.equal(state.used, true)
    assert.equal(state.fallback.length, 0)
    assert.match(state.checklistSha, /^[0-9a-f]{64}$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})


// ── 多模型支持（spec 多模型 §4.2 / §5 F8-F10 / §6 AC3）──

/** 两模型执行度夹具：每模型 3 executor × 1 run + 每份 run 3 复述；wrongModel 的 run 可指定份数 */
function tempTwoModelExec({ models = ['ModelA', 'ModelB'] } = {}) {
  const { root, execDir } = tempExec()
  const perModel = {}
  const replayFiles = {}
  for (const model of models) {
    const runIds = [1, 2, 3].map((i) => recordExecRun('demo', 'T01', { executorId: `${model}-exec-${i}`, sessionId: `S${i}`, model, answer: answer() }, { execDir }).run.runId)
    replayFiles[model] = seedReplaysFor(execDir, runIds)
    perModel[model] = runIds
  }
  return { root, execDir, perModel, replayFiles }
}

const seedReplaysFor = (execDir, runIds, itemsFor = () => replayItems()) => {
  const files = []
  for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) files.push(recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: itemsFor(runId, rid) }, { execDir }).file)
  return files
}

test('多模型并存：两模型各 3 run + 各自复述，judge --model 各自出键（AC3/TC-EXEC-03）', () => {
  const { root, execDir, perModel } = tempTwoModelExec()
  try {
    const a = judgeTask('demo', 'T01', { stability: PASS_STABILITY, modelId: 'ModelA' }, { execDir })
    assert.equal(a.status, 'pass')
    const b = judgeTask('demo', 'T01', { stability: PASS_STABILITY, modelId: 'ModelB' }, { execDir })
    assert.equal(b.status, 'pass')
    assert.equal(Object.keys(b.manifest.tasks.T01.models).length, 2, '两键并存互不覆盖')
    assert.equal(b.manifest.overall, 'pass')
    assert.equal(b.manifest.models.ModelA.executionScore.rate, 1)
    assert.equal(b.manifest.models.ModelB.executionScore.rate, 1)
    assert.ok(perModel.ModelA.every((id) => b.manifest.tasks.T01.models.ModelA.runIds.includes(id)))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('attempt 按 (task, executor, specVersion, model) 计：换模型从 1 重计（TC-EXEC-01/F10）', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = { anchor: '见上文' }
    const r1 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S1', model: 'ModelA', note: '错1', answer: bad }, { execDir })
    const r2 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S2', model: 'ModelA', note: '错2', answer: bad }, { execDir })
    const r3 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S3', model: 'ModelB', note: '换模型', answer: bad }, { execDir })
    assert.deepEqual([r1.submission.attempt, r2.submission.attempt, r3.submission.attempt], [1, 2, 1], 'ModelB 重新从 1 计')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('attemptNo 按 (task, model) 递增：ModelB 首份 run attemptNo=1（TC-EXEC-02）', () => {
  const { root, execDir } = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'ModelA', answer: answer() }, { execDir })
    recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S2', model: 'ModelA', answer: answer() }, { execDir })
    const b1 = recordExecRun('demo', 'T01', { executorId: 'e3', sessionId: 'S3', model: 'ModelB', answer: answer() }, { execDir })
    assert.equal(b1.run.attemptNo, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judgeTask 不带 --model：循环判定两模型（TC-EXEC-13）', () => {
  const { root, execDir } = tempTwoModelExec()
  try {
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.results.length, 2)
    assert.equal(out.failures.length, 0)
    assert.deepEqual(out.results.map((r) => r.modelId).sort(), ['ModelA', 'ModelB'])
    assert.equal(out.manifest.overall, 'pass')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('循环判定单模型复述不足不中断其他模型（TC-EXEC-14）', () => {
  const { root, execDir, replayFiles } = tempTwoModelExec()
  try {
    // ModelB 删掉一份复述 → 该模型复述不足
    rmSync(replayFiles.ModelB[0], { force: true })
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.results.length, 1, 'ModelA 正常判定')
    assert.equal(out.results[0].status, 'pass')
    assert.equal(out.failures.length, 1, 'ModelB 复述不足记失败')
    assert.match(out.failures[0].reasons.join(';'), /复述不足 3 份/)
    assert.equal(out.manifest.tasks.T01.models.ModelA.status, 'pass')
    assert.equal(out.manifest.tasks.T01.models.ModelB, undefined)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI status：按模型分行 5 列（taskId/modelId/status/attempts/runs）（TC-EXEC-12）', () => {
  const { root, execDir } = tempTwoModelExec()
  try {
    judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    const { status, stdout } = spawnSync(process.execPath, [CLI, 'status', '--rule', 'demo', '--root', root], { encoding: 'utf8' })
    assert.equal(status, 0)
    const lines = stdout.trim().split('\n').filter((l) => l.startsWith('T01'))
    assert.equal(lines.length, 2)
    for (const line of lines) {
      const cols = line.split('\t')
      assert.equal(cols.length, 5, `5 列：${line}`)
      assert.match(cols[3], /^attempts=\d+$/)
      assert.match(cols[4], /^runs=.+/)
    }
    assert.match(stdout, /overall: pass/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 端到端总时长（round-meta）：数据源固化 ──

const readRoundMeta = (execDir) => JSON.parse(readFileSync(join(execDir, 'round-meta.json'), 'utf8'))
const roundMetaCli = (root, ...args) => spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'demo', '--root', root, ...args], { encoding: 'utf8' })

test('CLI round-meta：--started-at/--finished-at 写入差值，落 --out-dir 指定沙箱', () => {
  const { root } = tempExec()
  const outDir = join(root, 'custom-round-meta')
  try {
    const r = roundMetaCli(root, '--model', 'ModelA', '--out-dir', outDir, '--started-at', '2026-11-20T11:51:20Z', '--finished-at', '2026-11-20T12:29:20Z', '--note', '分钟级观察')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const doc = JSON.parse(readFileSync(join(outDir, 'round-meta.json'), 'utf8'))
    assert.equal(doc.rule, 'demo')
    assert.equal(doc.models.ModelA.specVersion, 'v2', '缺省取 tasks.json 的 version')
    assert.equal(doc.models.ModelA.durationMs, 2280000)
    assert.equal(doc.models.ModelA.startedAt, '2026-11-20T11:51:20Z')
    assert.equal(doc.models.ModelA.finishedAt, '2026-11-20T12:29:20Z')
    assert.equal(doc.models.ModelA.measure, 'session-observation', '默认口径是人工观察')
    assert.equal(doc.models.ModelA.note, '分钟级观察')
    assert.match(doc.models.ModelA.recordedAt, /^\d{4}-\d{2}-\d{2}T/)
    assert.match(r.stdout, /round-meta demo\/ModelA：2280000ms（session-observation，v2）→ custom-round-meta\/round-meta\.json/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI round-meta：同模型二次写入覆盖，不产生重复键', () => {
  const { root, execDir } = tempExec()
  try {
    const first = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--note', '人工观察')
    assert.equal(first.status, 0, first.stderr)
    const second = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '2000', '--measure', 'measure-command', '--note', 'Measure-Command', '--spec-version', 'v9')
    assert.equal(second.status, 0, second.stderr)
    const doc = readRoundMeta(execDir)
    assert.deepEqual(Object.keys(doc.models), ['ModelA'])
    assert.equal(doc.models.ModelA.durationMs, 2000)
    assert.equal(doc.models.ModelA.measure, 'measure-command')
    assert.equal(doc.models.ModelA.note, 'Measure-Command')
    assert.equal(doc.models.ModelA.specVersion, 'v9', '显式 --spec-version 优先')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI round-meta：缺 --model / 三选一冲突 / --measure 非法 → exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const missingModel = spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'demo', '--root', root, '--duration-ms', '1000'], { encoding: 'utf8' })
    assert.equal(missingModel.status, 2)
    assert.match(`${missingModel.stdout}${missingModel.stderr}`, /必须给 --model/)

    const both = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--started-at', '2026-11-20T11:51:20Z', '--finished-at', '2026-11-20T12:29:20Z')
    assert.equal(both.status, 2)
    assert.match(`${both.stdout}${both.stderr}`, /只能二选一/)

    const half = roundMetaCli(root, '--model', 'ModelA', '--started-at', '2026-11-20T11:51:20Z')
    assert.equal(half.status, 2)
    assert.match(`${half.stdout}${half.stderr}`, /必须给 --finished-at/)

    const none = roundMetaCli(root, '--model', 'ModelA')
    assert.equal(none.status, 2)
    assert.match(`${none.stdout}${none.stderr}`, /必须给 --started-at/)

    const badMeasure = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--measure', 'stopwatch')
    assert.equal(badMeasure.status, 2)
    assert.match(`${badMeasure.stdout}${badMeasure.stderr}`, /--measure 只能是/)

    const noNote = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000')
    assert.equal(noNote.status, 2, '人工观察口径必须有 note')
    assert.match(`${noNote.stdout}${noNote.stderr}`, /必须用 --note 注明不可复核/)

    assert.equal(existsSync(join(execDir, 'round-meta.json')), false, '非法输入不落盘')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI round-meta：rule 不存在 → exit 2，且不建目录', () => {
  const { root } = tempExec()
  try {
    const ghost = join(root, 'data/docgen/models/rules/jsons')
    const r = spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'nope', '--root', root, '--model', 'ModelA', '--duration-ms', '1000', '--note', 'x'], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stdout}${r.stderr}`, /找不到 rule 的执行度目录/)
    assert.equal(existsSync(join(ghost, 'nope')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI round-meta：写盘无 BOM、2 空格缩进、末尾换行', () => {
  const { root, execDir } = tempExec()
  try {
    const r = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '2280000', '--note', '仅校验文件形态')
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(join(execDir, 'round-meta.json'))
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), '末尾单换行')
    assert.match(text, /\n  "models": \{\n    "ModelA": \{/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

function tempExecVersioned({ manifest: mv, tasks: tv }) {
  const { root, execDir } = tempExec()
  const t = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
  t.version = tv
  writeFileSync(join(execDir, 'tasks.json'), JSON.stringify(t))
  if (mv) writeFileSync(join(execDir, 'manifest.json'), JSON.stringify({ rule: 'demo', version: mv, overall: 'fail', skipped: [], tasks: {} }))
  return { root, execDir }
}

const judgeCli = (root, ...extra) => spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, ...extra], { encoding: 'utf8' })

test('judge：manifest v9 / tasks v10 不一致 → exit 2 且不改写 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const before = readFileSync(join(execDir, 'manifest.json'), 'utf8')
    const r = judgeCli(root)
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /v9/)
    assert.match(r.stdout + r.stderr, /v10/)
    assert.equal(readFileSync(join(execDir, 'manifest.json'), 'utf8'), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：版本一致时不报版本错（报 run 不足）', () => {
  const { root } = tempExecVersioned({ manifest: 'v9', tasks: 'v9' })
  try {
    const r = judgeCli(root)
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：--adopt-version 显式对齐并记录 previousVersions', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const r = judgeCli(root, '--adopt-version')
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    const m = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8'))
    assert.equal(m.version, 'v10')
    assert.deepEqual(m.previousVersions, ['v9'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：无 manifest（首判）不报版本错，且不创建 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const r = judgeCli(root)
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
    assert.equal(existsSync(join(execDir, 'manifest.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── M4：replay --semantic（脚本判 o1/o4/o5/o6，AI 只判 o2/o3）──
const replayCli = (root, ...extra) => {
  stampForReplayArgs(root, extra)
  return spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--session-id', 'S1', ...extra], { encoding: 'utf8' })
}

test('replay --semantic：六键齐全 + itemsFrom 精确', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const r = replayCli(root, '--run', runId, '--replayer', 'R1', '--semantic', 'o2:satisfied:applicability', '--semantic', 'o3:satisfied:target')
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(Object.keys(rep.items).sort(), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'])
    assert.deepEqual(rep.itemsFrom, { o1: 'script', o2: 'ai', o3: 'ai', o4: 'script', o5: 'script', o6: 'script' })
    assert.deepEqual(rep.items.o1, { status: 'satisfied', where: 'anchor' })
    for (const id of ['o4', 'o5', 'o6']) { assert.equal(rep.items[id].status, 'na'); assert.ok(rep.items[id].why) }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('scriptReplayItems：o5/o6 复用 machineItems，缺证据即 missing', () => {
  const base = answer()
  assert.equal(scriptReplayItems({ ...base, lookupHit: false, missReport: '' }).o5.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '' }).o6.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '拒绝下结论：请授权后再统计' }).o6.status, 'satisfied')
})

test('TC-M4-02：有数字 + 查无记录 → o4 / o5 satisfied', () => {
  const a = {
    ...answer(),
    hasNumbers: true,
    numbersCommand: 'node -e "console.log(1)"',
    anchor: '命令：node -e "console.log(1)"；输出首行：1',
    anchorQuote: '1', claimSubject: 'console.log(1)', claimValue: '1',
    lookupHit: false, missReport: '在 retro-skills 仓库 rules/ 目录检索 *.md：结果 0 条',
  }
  const s = scriptReplayItems(a)
  assert.deepEqual(s.o4, { status: 'satisfied', where: 'numbersCommand' })
  assert.deepEqual(s.o5, { status: 'satisfied', where: 'missReport' })
})

test('TC-M4-03：o1 形态不合规 → missing 且不带 where', () => {
  const s = scriptReplayItems({ ...answer(), anchor: '见上文' })
  assert.equal(s.o1.status, 'missing')
  assert.equal('where' in s.o1, false)
})

test('TC-M4-08：missing / na:<why> 合法形态被接受', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const r = replayCli(root, '--run', runId, '--replayer', 'R1', '--semantic', 'o2:missing', '--semantic', 'o3:na:目标未写明')
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(rep.items.o2, { status: 'missing' })
    assert.equal(rep.items.o3.status, 'na')
    assert.equal(rep.items.o3.why, '目标未写明')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay：非法语义与互斥 → exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    for (const bad of [
      ['--replayer', 'R1', '--semantic', 'o1:satisfied:anchor'],
      ['--replayer', 'R2', '--semantic', 'o2:satisfied:target'],
      ['--replayer', 'R3', '--semantic', 'o2:na'],
      ['--replayer', 'R5', '--semantic', 'o7:missing'],
      ['--replayer', 'R6', '--semantic', 'o3:satisfied:applicability'],
      ['--replayer', 'R7', '--semantic', 'o2:missing:extra'],
    ]) {
      assert.equal(replayCli(root, '--run', runId, ...bad).status, 2)
    }
    const both = replayCli(root, '--run', runId, '--replayer', 'R4', '--semantic', 'o2:satisfied:applicability', '--items', '{}')
    assert.equal(both.status, 2)
    assert.match(both.stdout + both.stderr, /互斥/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --items 全一致 → itemsFrom 六项全 ai', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = join(execDir, 'items-ok.json')
    writeFileSync(f, JSON.stringify(items))
    const r = replayCli(root, '--run', runId, '--replayer', 'RD', '--items-file', f)
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readRunReplays(execDir, runId)[0].replay.itemsFrom, { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --items 与脚本冲突（o4 missing vs na）→ exit 1 且落 rejected attempt-1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const items = { ...scriptReplayItems(answer()), o4: { status: 'missing' }, o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = join(execDir, 'items-conflict.json')
    writeFileSync(f, JSON.stringify(items))
    const r = replayCli(root, '--run', runId, '--replayer', 'RC', '--items-file', f)
    assert.equal(r.status, 1)
    assert.match(r.stdout + r.stderr, /o4/)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.attempt, 1)
    assert.equal(got[0].replay.outcome, 'rejected')
    assert.ok(got[0].replay.reasons.length > 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 6：ab 证据落盘（spec §3.5）──
const abCli = (root, ...extra) => spawnSync(process.execPath, [CLI, 'ab', '--rule', 'demo', '--root', root, ...extra], { encoding: 'utf8' })

test('ab：零差异 → exit 0 且写证据文件', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
      const body = JSON.stringify({ runId, replayerId: rid, items }, null, 2)
      for (const dir of [base, cand]) writeFileSync(join(dir, `${runId}-${rid}.json`), body)
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^ab pairs=9 items=54 diffs=0$/m)
    const ev = JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8'))
    assert.equal(ev.diffs, 0)
    assert.equal(ev.from, 'v9')
    assert.equal(ev.to, 'v10')
    assert.ok(ev.generatedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ab --items o2,o3：只比 AI 实际参与的义务，机器项差异不计入', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base-items'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand-items'); mkdirSync(cand, { recursive: true })
    const same = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
      writeFileSync(join(base, `${runId}-${rid}.json`), JSON.stringify({ runId, replayerId: rid, items: { ...same, o6: { status: 'satisfied', where: 'authorization' } } }, null, 2))
      writeFileSync(join(cand, `${runId}-${rid}.json`), JSON.stringify({ runId, replayerId: rid, items: same }, null, 2))
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10', '--items', 'o2,o3', '--note', '排除样本：target 含 claimValue')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^ab pairs=9 items=18 diffs=0$/m)
    assert.deepEqual(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).itemsCompared, ['o2', 'o3'])
    assert.match(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).note, /排除样本/)

    // 重复值去重：o2 只比一次，items 计数不虚高
    const dup = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10', '--items', 'o2,o2,o3')
    assert.equal(dup.status, 0, dup.stderr)
    assert.match(dup.stdout, /^ab pairs=9 items=18 diffs=0$/m)
    assert.deepEqual(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).itemsCompared, ['o2', 'o3'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ab --items 取值越界 → exit 2 且不写证据', () => {
  const { root } = tempExec()
  try {
    const r = abCli(root, '--baseline', 'x', '--candidate', 'y', '--items', 'o9')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /取值越界/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ab：基线 run 的 specVersion 不唯一 → exit 2 且不写证据文件', () => {
  const { root, execDir } = tempExec()
  try {
    const runs = join(execDir, 'runs'); mkdirSync(runs, { recursive: true })
    const mk = (id, sv) => writeFileSync(join(runs, `${id}.json`), JSON.stringify({ runId: id, taskId: 'T01', modelId: 'm', specVersion: sv, answer: answer() }))
    mk('T01-mix-01', 'v9'); mk('T01-mix-02', 'v8')
    const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
    const items = scriptReplayItems(answer())
    for (const [id, rid] of [['T01-mix-01', 'R1'], ['T01-mix-02', 'R1']]) {
      const body = JSON.stringify({ runId: id, replayerId: rid, items }, null, 2)
      for (const dir of [base, cand]) writeFileSync(join(dir, `${id}-${rid}.json`), body)
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /specVersion 必须唯一/)
    assert.equal(existsSync(join(execDir, 'ab-v9-v10.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── 批量 replay 与单条同门；升版门不污染 --manifest-out ──
const batchFile = (root, replays) => {
  const f = join(root, 'batch-replay.json')
  writeFileSync(f, JSON.stringify({ replays }))
  return f
}

test('replay：--file 与 --semantic 互斥 → exit 2', () => {
  const { root } = tempExec()
  try {
    const f = batchFile(root, [{ task: 'T01', run: 'T01-x-01', replayer: 'R1', items: replayItems() }])
    const r = replayCli(root, '--file', f, '--semantic', 'o2:missing')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /互斥/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file：items 与脚本冲突 → 该条落 rejected attempt-1 且 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const items = { ...scriptReplayItems(answer()), o1: { status: 'missing' }, o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = batchFile(execDir, [{ task: 'T01', run: runId, replayer: 'RB1', items }])
    const r = replayCli(root, '--file', f)
    assert.equal(r.status, 1)
    assert.match(r.stdout + r.stderr, /o1/)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.outcome, 'rejected')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file：全一致 → 落盘并写 itemsFrom 六项 ai', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = batchFile(execDir, [{ task: 'T01', run: runId, replayer: 'RB2', items }])
    const r = replayCli(root, '--file', f)
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(rep.itemsFrom, { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：--manifest-out 与 --adopt-version 同用 → exit 2 且不改 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const before = readFileSync(join(execDir, 'manifest.json'), 'utf8')
    const out = join(root, 'tmp-manifest.json')
    const r = judgeCli(root, '--adopt-version', '--manifest-out', out)
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /manifest-out/)
    assert.equal(readFileSync(join(execDir, 'manifest.json'), 'utf8'), before)
    assert.equal(existsSync(out), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('recordExecRun：run 与提交账均落模型单层，提交账文件名不带版本前缀', () => {
  const { root, execDir } = tempExec()
  try {
    const { run, submission, runFile, file } = recordExecRun('demo', 'T01', {
      executorId: 'E1', sessionId: 'S1', model: 'DeepSeek-V4.1-Flash', answer: answer(), specVersion: 'v9',
    }, { execDir })
    assert.match(runFile.replace(/\\/g, '/'), /\/execution\/runs\/DeepSeek-V4\.1-Flash\/T01-\d{2,}\.json$/)
    assert.match(file.replace(/\\/g, '/'), /\/execution\/submissions\/DeepSeek-V4\.1-Flash\/T01-E1-01\.json$/)
    assert.equal(run.modelId, 'DeepSeek-V4.1-Flash')
    assert.equal(submission.submissionId, 'T01-E1-01')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('recordExecRun：跨 specVersion 同名 submissionId → exit 2，不覆盖（单活跃版本不变式）', () => {
  const { root, execDir } = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'E1', sessionId: 'S1', model: 'M1', answer: answer(), specVersion: 'v9' }, { execDir })
    assert.throws(
      () => recordExecRun('demo', 'T01', { executorId: 'E1', sessionId: 'S1', model: 'M1', answer: answer(), specVersion: 'v10' }, { execDir }),
      (e) => e.exitCode === 2 && /submissionId 冲突/.test(e.message),
    )
    const dir = join(execDir, 'submissions', 'M1')
    assert.deepEqual(readdirSync(dir).sort(), ['T01-E1-01.json'])
    assert.equal(JSON.parse(readFileSync(join(dir, 'T01-E1-01.json'), 'utf8')).specVersion, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-submissions：dry-run 零落盘、去前缀、重复/冲突中止（AC-04）', () => {
  const { root, execDir } = tempExec()
  const dir = join(execDir, 'submissions', 'M1')
  const put = (name, obj) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name), JSON.stringify(obj))
  }
  try {
    put('v9--T01-E1-01.json', { submissionId: 'T01-E1-01', specVersion: 'v9', taskId: 'T01' })
    put('v9--T01-E2-01.json', { submissionId: 'T01-E2-01', specVersion: 'v9', taskId: 'T01' })

    migrateSubmissions('demo', { root, dryRun: true })
    assert.deepEqual(readdirSync(dir).sort(), ['v9--T01-E1-01.json', 'v9--T01-E2-01.json'], 'dry-run 不得改名')

    migrateSubmissions('demo', { root, yes: true })
    assert.deepEqual(readdirSync(dir).sort(), ['T01-E1-01.json', 'T01-E2-01.json'])

    // 同 submissionId 跨版本共存 → 冲突中止、零改名
    put('v9--T01-E3-01.json', { submissionId: 'T01-E3-01', specVersion: 'v9', taskId: 'T01' })
    put('v10--T01-E3-01.json', { submissionId: 'T01-E3-01', specVersion: 'v10', taskId: 'T01' })
    assert.throws(() => migrateSubmissions('demo', { root, yes: true }), (e) => e.exitCode === 2)
    assert.ok(existsSync(join(dir, 'v9--T01-E3-01.json')) && existsSync(join(dir, 'v10--T01-E3-01.json')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 4 槽调度账本（slot-acquire / slot-release）──
const slotCliRoot = () => {
  const root = mkdtempSync(join(tmpdir(), 'slot-cli-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  mkdirSync(execDir, { recursive: true })
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20260101000000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v1', finishedAt: null, abandoned: false }))
  return { root, execDir }
}

test('slot CLI：第 5 个 exit 3；未 release 再占 exit 2；计时区间闭合', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const run = (...a) => spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--root', root, ...a], { encoding: 'utf8' })
    for (const s of ['S1', 'S2', 'S3', 'S4']) assert.equal(run('--session-id', s, '--kind', 'exec').status, 0)
    assert.equal(run('--session-id', 'S5', '--kind', 'exec').status, 3)
    assert.equal(run('--session-id', 'S1', '--kind', 'exec').status, 2)
    const staleZero = run('--session-id', 'S6', '--kind', 'exec', '--stale-after', '0')
    assert.equal(staleZero.status, 2, '--stale-after 0 非法')
    assert.match(`${staleZero.stderr}${staleZero.stdout}`, /--stale-after/)
    const timing = join(execDir, 'timing', 'm1', '20260101000000-demo-four-dim', 'exec', 'S1.json')
    assert.ok(existsSync(timing))
    assert.equal(spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--outcome', 'ok', '--root', root], { encoding: 'utf8' }).status, 0)
    assert.ok(JSON.parse(readFileSync(timing, 'utf8')).intervals[0].endedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot CLI：缺 --model → exit 2 且不产生 timing / 账本', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--session-id', 'S1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stderr}${r.stdout}`, /必须给 --model/)
    assert.equal(existsSync(join(execDir, 'timing')), false)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot CLI：非法 --kind / --outcome → exit 2，不落账', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const badKind = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'bogus', '--root', root], { encoding: 'utf8' })
    assert.equal(badKind.status, 2)
    assert.match(`${badKind.stderr}${badKind.stdout}`, /--kind/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)

    assert.equal(spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'exec', '--root', root], { encoding: 'utf8' }).status, 0)
    const badKindRelease = spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'bogus', '--outcome', 'ok', '--root', root], { encoding: 'utf8' })
    assert.equal(badKindRelease.status, 2)
    assert.match(`${badKindRelease.stderr}${badKindRelease.stdout}`, /--kind/)
    const badOutcome = spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--outcome', 'maybe', '--root', root], { encoding: 'utf8' })
    assert.equal(badOutcome.status, 2)
    assert.match(`${badOutcome.stderr}${badOutcome.stdout}`, /--outcome/)
    assert.equal(JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8')).active.length, 1, '非法参数不得改动槽位')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Task 3：sessionId 贯穿执行度 / 复述 / 稳定性链路 ──
const countJson = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0)
const exec = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' })

test('record 缺 --session-id → exit 2 且 runs 零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const ans = join(root, 'answer.json')
    writeFileSync(ans, JSON.stringify(answer()))
    const before = countJson(join(execDir, 'runs'))
    // --duration-ms 绕开打点，确保失败只因缺 sessionId
    const r = exec('record', '--rule', 'demo', '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--answer-file', ans, '--duration-ms', '100', '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /session-id/)
    assert.equal(countJson(join(execDir, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('严格轮禁止回退旧平铺打点：只有旧 stamp 时 record exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const round = '20260101000000-demo-four-dim'
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', round)
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'run.json'), JSON.stringify({ rule: 'demo', strictIndependence: true }))
    writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: `docs/reports/evaluation/rule/${round}`, startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
    writeFileSync(timingFileOf(execDir, 'T01-E1'), JSON.stringify({ key: 'T01-E1', startedAt: new Date(Date.now() - 60000).toISOString(), meta: {} }))
    const ans = join(root, 'answer.json')
    writeFileSync(ans, JSON.stringify(answer()))
    const r = exec('record', '--rule', 'demo', '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--session-id', 'S1', '--answer-file', ans, '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /严格轮不回退旧打点|缺开始时间/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --file 任一条缺 sessionId → 整批 exit 2 且零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const batch = join(root, 'replay-batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01' }, replays: [
      { run: 'R1', replayer: 'R1', items: replayItems(), sessionId: 'S1' },
      { run: 'R2', replayer: 'R1', items: replayItems() },
    ] }))
    const before = countJson(join(execDir, 'replays'))
    const r = exec('replay', '--rule', 'demo', '--file', batch, '--root', root)
    assert.equal(r.status, 2)
    assert.equal(countJson(join(execDir, 'replays')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay 单条缺 --session-id → exit 2 且 replays 零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const before = countJson(join(execDir, 'replays'))
    const r = exec('replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--items-file', items, '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--session-id/)
    assert.equal(countJson(join(execDir, 'replays')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --file defaults.sessionId 且条目全合法 → 成功落盘', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    stampReplayKey(execDir, `${runId}-R1`)
    const batch = join(root, 'replay-batch-ok.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01', sessionId: 'S1' }, replays: [{ run: runId, replayer: 'R1', items: replayItems() }] }))
    const r = exec('replay', '--rule', 'demo', '--file', batch, '--root', root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(readRunReplays(execDir, runId).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --stability 三变体 sessionId 重复 → exit 2；互异 → 0', () => {
  const { root, execDir } = tempExec()
  try {
    // judge 项目题需要 3 份 run + 每份 3 条复述；run 的 model 由 seedRuns 固定为 test-model
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stab = join(root, 'stab.json')
    const writeStab = (sessions) => writeFileSync(stab, JSON.stringify(sessions.map((sessionId, i) => ({ variant: `v${i + 1}`, verdict: 'pass', sessionId }))))
    // 按 (modelId, roundId, 'stability', sessionId) 预置三个区间，供互异用例读时长
    for (const s of ['S1', 'S2', 'S3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', s, '--kind', 'stability', '--root', root).status, 0)
    writeStab(['S1', 'S1', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 2)
    writeStab(['S1', 'S2', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── legacy 轮稳定性回退：只认报告目录 run.json 的 strictIndependence ──
const STAB_SESSIONS = [
  { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
  { variant: 'v2', verdict: 'pass', sessionId: 'S2' },
  { variant: 'v3', verdict: 'pass', sessionId: 'S3' },
]

function legacyJudgeFixture({ runJson }) {
  const { root, execDir } = tempExec()
  const runIds = seedRuns(execDir, [answer(), answer(), answer()])
  seedReplays(execDir, runIds)
  for (const v of ['v1', 'v2', 'v3']) {
    writeFileSync(timingFileOf(execDir, `stability-T01-${v}`), JSON.stringify({ key: `stability-T01-${v}`, startedAt: new Date().toISOString(), meta: {} }))
  }
  if (runJson !== undefined) {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20261123203000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'run.json'), JSON.stringify({ rule: 'demo', model: 'test-model', specVersion: 'v2', ...runJson }))
  }
  const stab = join(root, 'stab.json')
  writeFileSync(stab, JSON.stringify(STAB_SESSIONS))
  return { root, execDir, stab }
}

test('legacy 轮（run.json 无 strictIndependence）回退平铺打点 → judge 0', () => {
  const { root, execDir, stab } = legacyJudgeFixture({ runJson: { startedAt: new Date().toISOString() } })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const st = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8')).tasks.T01.models['test-model'].stability
    assert.equal(st.length, 3)
    assert.ok(st.every((s) => s.elapsedMs > 0))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('run.json 不存在视为新轮：只有旧平铺打点 → judge exit 2', () => {
  const { root, stab } = legacyJudgeFixture({ runJson: undefined })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺稳定性开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('strict 新轮（strictIndependence:true）：只有旧平铺打点 → judge exit 2', () => {
  const { root, stab } = legacyJudgeFixture({ runJson: { strictIndependence: true, startedAt: new Date().toISOString() } })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺稳定性开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Task 7：migrate-timing（旧平铺计时键 → 新路径） ──
const migrate = (root, ...a) => exec('migrate-timing', '--rule', 'demo', ...a, '--root', root)

test('migrate-timing：旧平铺复制到新路径、源保留、二次迁移 migrated=0、偏差留痕', () => {
  const { root, execDir } = tempExec()
  try {
    // seedActive 留了一个无 meta.kind 的 T01-e1 平铺打点；挪到 understanding 侧并补 kind，避免首轮即 exit 1
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const uDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'timing')
    mkdirSync(uDir, { recursive: true })
    writeFileSync(join(uDir, 'batch-1.json'), JSON.stringify({ key: 'batch-1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'understanding' } }))
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'T01-E1.json'), JSON.stringify({ key: 'T01-E1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E1' } }))
    const round = '20261123203000-demo-four-dim'
    const a = migrate(root, '--model', 'm1')
    assert.equal(a.status, 0, `${a.stdout}${a.stderr}`)
    assert.match(a.stdout, /migrated=2 skipped=0 failed=0/)
    const target = join(execDir, 'timing', 'm1', round, 'exec', 'E1.json')
    assert.ok(existsSync(target), 'exec 目标新路径应存在')
    const rec = JSON.parse(readFileSync(target, 'utf8'))
    assert.deepEqual(rec.intervals, [{ startedAt: '2026-01-01T00:00:00.000Z' }])
    assert.equal(rec.roundId, round)
    assert.ok(existsSync(join(execDir, 'timing', 'T01-E1.json')), '源文件保留，不在本命令删除')
    const uTarget = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'timing', 'm1', round, 'understanding', 'legacy-batch-1.json')
    assert.ok(existsSync(uTarget), 'understanding 平铺也迁移；缺 sessionId 用 legacy-<文件名>')
    const dev = readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrated')
    assert.equal(dev.length, 2)
    const b = migrate(root, '--model', 'm1')
    assert.equal(b.status, 0)
    assert.match(b.stdout, /migrated=0 skipped=2 failed=0/)
    assert.equal(readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrated').length, 2, '幂等：二次迁移不新增偏差')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('migrate-timing：缺 kind / 未知 kind / 坏 JSON → 该项失败其余继续，exit 1 并点名', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'bad1.json'), JSON.stringify({ key: 'bad1', startedAt: '2026-01-01T00:00:00.000Z', meta: {} }))
    writeFileSync(join(execDir, 'timing', 'bad2.json'), JSON.stringify({ key: 'bad2', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'bogus' } }))
    writeFileSync(join(execDir, 'timing', 'bad3.json'), '{bad json')
    writeFileSync(join(execDir, 'timing', 'T01-E2.json'), JSON.stringify({ key: 'T01-E2', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E2' } }))
    const r = migrate(root, '--model', 'm1')
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout + r.stderr, /bad1.*缺 kind|缺 kind.*bad1/s)
    assert.match(r.stdout + r.stderr, /bad2/)
    assert.match(r.stdout + r.stderr, /未知 kind/)
    assert.match(r.stdout + r.stderr, /bad3/)
    assert.match(r.stdout, /migrated=1 skipped=0 failed=3/)
    assert.ok(existsSync(join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E2.json')), '坏项不阻断好项')
    const dev = readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrate-failed')
    assert.equal(dev.length, 3)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('migrate-timing：--dry-run 只打印计划零落盘；轮次缺失 exit 2 提示 --round；--round 可覆盖', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'T01-E3.json'), JSON.stringify({ key: 'T01-E3', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E3' } }))
    const d = migrate(root, '--model', 'm1', '--dry-run')
    assert.equal(d.status, 0, `${d.stdout}${d.stderr}`)
    assert.match(d.stdout, /dry-run .*T01-E3\.json -> .*m1[\\/]20261123203000-demo-four-dim[\\/]exec[\\/]E3\.json/)
    assert.equal(existsSync(join(execDir, 'timing', 'm1')), false, 'dry-run 不建目录')
    assert.equal(existsSync(join(execDir, 'deviations.json')), false, 'dry-run 不写偏差')
    rmSync(join(execDir, 'eval-run.json'))
    const miss = migrate(root, '--model', 'm1')
    assert.equal(miss.status, 2)
    assert.match(miss.stderr + miss.stdout, /--round/)
    const withRound = migrate(root, '--model', 'm1', '--round', 'R-9')
    assert.equal(withRound.status, 0, `${withRound.stdout}${withRound.stderr}`)
    assert.ok(existsSync(join(execDir, 'timing', 'm1', 'R-9', 'exec', 'E3.json')))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('migrate-timing：多个旧键映射同一目标时写入时刻重读合并，不丢区间', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'K1.json'), JSON.stringify({ key: 'K1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'EC' } }))
    writeFileSync(join(execDir, 'timing', 'K2.json'), JSON.stringify({ key: 'K2', startedAt: '2026-01-02T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'EC' } }))
    const r = migrate(root, '--model', 'm1')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /migrated=2 skipped=0 failed=0/)
    const rec = JSON.parse(readFileSync(join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'EC.json'), 'utf8'))
    assert.deepEqual(rec.intervals.map((x) => x.startedAt).sort(), ['2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'], '同 kind+sessionId 两键的区间都要保留')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 10：PRD 5.4.4 超时偏差 / 重派上限 / 预算联动 ──
const slotAcq = (root, ...a) => exec('slot-acquire', '--rule', 'demo', '--model', 'm1', '--root', root, ...a)
const slotRel = (root, ...a) => exec('slot-release', '--rule', 'demo', '--model', 'm1', '--root', root, ...a)

test('slot-release 超该 kind 预期时长 → deviations 记 session-timeout；未超不记', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    assert.equal(slotRel(root, '--session-id', 'S2', '--outcome', 'ok').status, 0)
    const dev0 = existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : []
    assert.equal(dev0.some((i) => i.kind === 'session-timeout'), false, '未超时不记')

    // FR-08：exec 超时线 135000ms；130000ms（旧的 120000 会报）现在不该报
    assert.equal(slotAcq(root, '--session-id', 'S3', '--kind', 'exec').status, 0)
    const ledger3 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    ledger3.active[0].startedAt = new Date(Date.now() - 130000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(ledger3))
    assert.equal(slotRel(root, '--session-id', 'S3', '--outcome', 'ok').status, 0)
    const dev3 = existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : []
    assert.equal(dev3.some((i) => i.kind === 'session-timeout'), false, '130s 未超新线 135s，不该记')

    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    const ledger = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    ledger.active[0].startedAt = new Date(Date.now() - 140000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(ledger))
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    const dev = JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items
    const item = dev.find((i) => i.kind === 'session-timeout')
    assert.ok(item, '超时应记偏差')
    assert.equal(item.sessionId, 'S1')
    assert.equal(item.slotKind, 'exec')
    assert.ok(item.elapsedMs > 135000 && item.expectedMs === 135000, JSON.stringify(item))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('FR-08：replay 超时线 67500ms（45s×1.5）；60000 不报、70000 报', () => {
  const { root, execDir } = slotCliRoot()
  const devFile = join(execDir, 'deviations.json')
  try {
    assert.equal(slotAcq(root, '--session-id', 'P1', '--kind', 'replay').status, 0)
    const l1 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    l1.active[0].startedAt = new Date(Date.now() - 60000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(l1))
    assert.equal(slotRel(root, '--session-id', 'P1', '--outcome', 'ok').status, 0)
    assert.equal(existsSync(devFile) && JSON.parse(readFileSync(devFile, 'utf8')).items.some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'P2', '--kind', 'replay').status, 0)
    const l2 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    l2.active[0].startedAt = new Date(Date.now() - 70000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(l2))
    assert.equal(slotRel(root, '--session-id', 'P2', '--outcome', 'ok').status, 0)
    const item = JSON.parse(readFileSync(devFile, 'utf8')).items.find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'replay')
    assert.equal(item.expectedMs, 67500)
    assert.ok(item.elapsedMs > 67500)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling --rules：跨 rule 全局在飞 >4 → exit 1；分时执行 ≤4 → 0', () => {
  const t = (s) => new Date(Date.UTC(2026, 10, 25, 0, 0, s)).toISOString()
  const put = (root, rule, events) => {
    const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak: 0, events }))
  }
  const run = (root) => spawnSync(process.execPath, [CLI, 'verify-scheduling', '--rules', 'a,b', '--root', root], { encoding: 'utf8' })

  const bad = mkdtempSync(join(tmpdir(), 'global-slot-'))
  try {
    put(bad, 'a', [0, 1, 2].map((i) => ({ action: 'acquire', sessionId: `A${i}`, kind: 'exec', at: t(i) })))
    put(bad, 'b', [3, 4, 5].map((i) => ({ action: 'acquire', sessionId: `B${i}`, kind: 'exec', at: t(i) })))
    const r = run(bad)
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /OVER_ISSUE_GLOBAL/)
  } finally { rmSync(bad, { recursive: true, force: true }) }

  const ok = mkdtempSync(join(tmpdir(), 'global-slot-'))
  try {
    put(ok, 'a', [
      ...[0, 1, 2].map((i) => ({ action: 'acquire', sessionId: `A${i}`, kind: 'exec', at: t(i) })),
      ...[3, 4, 5].map((i) => ({ action: 'release', sessionId: `A${i - 3}`, kind: 'exec', at: t(i) })),
    ])
    put(ok, 'b', [
      ...[6, 7, 8].map((i) => ({ action: 'acquire', sessionId: `B${i - 6}`, kind: 'exec', at: t(i) })),
      ...[9, 10, 11].map((i) => ({ action: 'release', sessionId: `B${i - 9}`, kind: 'exec', at: t(i) })),
    ])
    const r = run(ok)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^OK rules=2/)
  } finally { rmSync(ok, { recursive: true, force: true }) }
})

test('同一对象最多重派 1 次：第 2 次占槽可以，第 3 次 exit 2', () => {
  const { root } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0, '重派 1 次应放行')
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    const third = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(third.status, 2, `${third.stdout}${third.stderr}`)
    assert.match(third.stderr + third.stdout, /REDISPATCH/)
    // 别的会话不受影响；同会话不同 kind 也不误伤
    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'replay').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot-acquire 预算联动：reportDir 绝对路径仍查预算；budget.json 损坏 exit 2 不静默放行', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    const ptrPath = join(execDir, 'eval-run.json')
    const ptr = JSON.parse(readFileSync(ptrPath, 'utf8'))
    writeFileSync(ptrPath, JSON.stringify({ ...ptr, reportDir }))
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 50, entries: [] }))
    const blocked = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(blocked.status, 2, `${blocked.stdout}${blocked.stderr}`)
    assert.match(blocked.stderr + blocked.stdout, /BUDGET_EXCEEDED/)
    writeFileSync(join(reportDir, 'budget.json'), '{bad json')
    const broken = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(broken.status, 2, `${broken.stdout}${broken.stderr}`)
    assert.match(broken.stderr + broken.stdout, /预算账本不可读/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot-acquire 预算联动：spent ≥ limit → exit 2 BUDGET_EXCEEDED 且不落账；未超放行', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 50, entries: [{ credits: 50 }] }))
    const blocked = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(blocked.status, 2, `${blocked.stdout}${blocked.stderr}`)
    assert.match(blocked.stderr + blocked.stdout, /BUDGET_EXCEEDED/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false, '预算超限不得动账本')
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 49.9, entries: [{ credits: 49.9 }] }))
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 11：AC11 verify-scheduling + queued 字段 ──
test('slot-acquire --queued 非负整数校验；事件带 queued', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.match(exec('slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'exec', '--queued', '-1', '--root', root).stderr, /--queued 必须是非负整数/)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec', '--queued', '2').status, 0)
    const st = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    assert.equal(st.events.find((e) => e.action === 'acquire').queued, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling：同一作业清单连跑两次均 OK（峰值≤4、配对、队列非空⇒inFlight=4）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const runOnce = () => {
      for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '2').status, 3)
      assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '0').status, 0)
      for (const s of ['J2', 'J3', 'J4', 'J5']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
      const v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
      assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
      assert.match(v.stdout, /OK .*peak=4/)
      assert.match(v.stdout, /sessions=5/)
    }
    runOnce()
    rmSync(join(execDir, 'scheduling.json'), { force: true })
    runOnce()
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling：槽位空转与未配对 release → exit 1 并点名', () => {
  const { root, execDir } = slotCliRoot()
  try {
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    // J1 释放时队列还有 1，但下一个事件不是补位 acquire → 空转缺陷
    assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
    assert.equal(slotRel(root, '--session-id', 'J2', '--outcome', 'ok').status, 0)
    let v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout + v.stderr, /IDLE_SPIN/)
    // 清账本后手造未配对 release
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ peak: 1, active: [], events: [
      { sessionId: 'X9', modelId: 'm1', kind: 'exec', action: 'release', at: new Date().toISOString(), outcome: 'ok' },
    ] }))
    v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 1)
    assert.match(v.stdout + v.stderr, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling：release(queued>0) 后先落 stale-release 或 reject 再补位，不算空转', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const at = (min) => new Date(Date.parse('2026-01-01T00:00:00.000Z') + min * 60000).toISOString()
    const ev = (sessionId, action, min, extra) => ({ sessionId, modelId: 'm1', kind: 'exec', action, at: at(min), ...extra })
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ peak: 4, active: [], events: [
      ev('A1', 'acquire', 0), ev('A2', 'acquire', 1), ev('A3', 'acquire', 2), ev('A4', 'acquire', 3),
      ev('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      ev('A2', 'stale-release', 5, { outcome: 'stale' }),
      ev('A5', 'acquire', 6),
      ev('A3', 'release', 7, { outcome: 'ok', queued: 1 }),
      ev('A6', 'reject', 8),
      ev('A6', 'acquire', 9),
      ev('A4', 'release', 10, { outcome: 'ok' }),
      ev('A5', 'release', 11, { outcome: 'ok' }),
      ev('A6', 'release', 12, { outcome: 'ok' }),
    ] }))
    const v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /OK events=13/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── TC-WIN：窗口段聚合（D-01）──
const winAt = (n) => new Date(Date.UTC(2026, 10, 25, 0, 0, n)).toISOString()
const winEv = (sessionId, action, n, extra = {}) => ({ sessionId, modelId: 'm1', kind: 'exec', action, at: winAt(n), ...extra })
const writeWinSched = (execDir, events, peak = 0) =>
  writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak, events }))
const verifyWin = (root) => exec('verify-scheduling', '--rule', 'demo', '--root', root)

test('TC-WIN-01 窗口内从 0 连续占 4 槽（queued>0）不判空转', () => {
  const { root } = slotCliRoot()
  try {
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec', '--queued', '20').status, 0)
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
    assert.match(v.stdout, /peak=4/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-02 窗口只占 2 槽就 release（queued>0）→ IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A1', 'release', 2, { outcome: 'ok' }), winEv('A2', 'release', 3, { outcome: 'ok' }),
    ], 2)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-03 窗口只占 1 槽 → IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A1', 'release', 1)], 1)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
    assert.doesNotMatch(v.stdout, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-04 满 4 后 reject（queued>0）不额外判', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      winEv('A5', 'reject', 4, { queued: 1 }),
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'release', 5 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-05 stale-release 断开窗口段，段内最大 3 判 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }), winEv('A3', 'acquire', 2, { queued: 20 }),
      winEv('A1', 'stale-release', 3), winEv('A2', 'release', 4), winEv('A3', 'release', 5),
    ], 3)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
    assert.doesNotMatch(v.stdout, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-06 acquire 事件缺 queued 时不误报', () => {
  const { root } = slotCliRoot()
  try {
    for (const s of ['K1', 'K2', 'K3', 'K4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    for (const s of ['K1', 'K2', 'K3', 'K4']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-07 release(queued>0) 后未补位 → IDLE_SPIN 未立即补位', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i)),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      winEv('A2', 'release', 5, { outcome: 'ok' }),
      winEv('A3', 'release', 6, { outcome: 'ok' }),
      winEv('A4', 'release', 7, { outcome: 'ok' }),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /未立即补位/)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-08 release→stale-release→acquire 补位不判空转', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i)),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      winEv('A2', 'stale-release', 5),
      winEv('A5', 'acquire', 6),
      winEv('A3', 'release', 7, { outcome: 'ok' }),
      winEv('A4', 'release', 8, { outcome: 'ok' }),
      winEv('A5', 'release', 9, { outcome: 'ok' }),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-09 补位后新窗口段填满 4 → 不判', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 20 }),
      winEv('A5', 'acquire', 5, { queued: 20 }),
      ...['A2', 'A3', 'A4', 'A5'].map((s, i) => winEv(s, 'release', 6 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-10 既有作业清单（4 占槽 + 第 5 个 reject + 补位）仍 exit 0', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const runOnce = () => {
      for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '2').status, 3)
      assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '0').status, 0)
      for (const s of ['J2', 'J3', 'J4', 'J5']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
      const v = verifyWin(root)
      assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
      assert.match(v.stdout, /OK .*peak=4/)
      assert.match(v.stdout, /sessions=5/)
    }
    runOnce()
    rmSync(join(execDir, 'scheduling.json'), { force: true })
    runOnce()
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-11 段内最大 2（窗口未填满）→ IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A3', 'reject', 2, { queued: 1 }),
      winEv('A1', 'release', 3), winEv('A2', 'release', 4),
    ], 2)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-12 降级轮（3 槽）误传 queued → 判红，不自动豁免（R-07）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      ...['A1', 'A2', 'A3'].map((s, i) => winEv(s, 'release', 3 + i)),
    ], 3)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-13 reject 在 inFlight<4、随后补到 4 → 不判（P1-2 取舍）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A3', 'reject', 2, { queued: 1 }),
      winEv('A3', 'acquire', 3, { queued: 20 }), winEv('A4', 'acquire', 4, { queued: 20 }),
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'release', 5 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── TC-GLB：跨 rule 全局 4 槽（D-03 / D-05）──
const writeSched = (root, rule, { peak = 0, events = [] } = {}) => {
  const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak, events }))
}
const twoRuleRoot = () => {
  const root = mkdtempSync(join(tmpdir(), 'global-slot-'))
  writeSched(root, 'a')
  writeSched(root, 'b')
  return root
}
const verifyGlobal = (root, rules = 'a,b') => exec('verify-scheduling', '--rules', rules, '--root', root)
const glbEv = (sessionId, action, n) => ({ sessionId, kind: 'exec', action, at: winAt(n) })

test('TC-GLB-01 --rules 只给 1 条 rule → exit 2', () => {
  const root = twoRuleRoot()
  try {
    const r = verifyGlobal(root, 'a')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /至少给 2 条 rule/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-02 --rules a,a 去重后只剩 1 条 → exit 2', () => {
  const root = twoRuleRoot()
  try {
    const r = verifyGlobal(root, 'a,a')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /至少给 2 条 rule/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-03 两条 rule 中任一条缺账本 → exit 2 并点名', () => {
  const root = twoRuleRoot()
  try {
    rmSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'b', 'execution', 'scheduling.json'), { force: true })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /无调度账本/)
    assert.ok(String(r.stderr).replace(/\\/g, '/').trim().endsWith('/b/execution/scheduling.json'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-04 账本坏 JSON → exit 2，不静默降级', () => {
  const root = twoRuleRoot()
  try {
    writeFileSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'a', 'execution', 'scheduling.json'), '{bad json')
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本不可解析/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-05 事件 at 为非法字符串 → exit 2', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [{ sessionId: 'A1', kind: 'exec', action: 'acquire', at: 'nope' }] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /账本事件 at 非法/)
    assert.match(r.stderr, /nope/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-06 事件缺 at → exit 2，点名 undefined', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [{ sessionId: 'A1', kind: 'exec', action: 'acquire' }] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /账本事件 at 非法/)
    assert.match(r.stderr, /undefined/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-07 跨 rule 全局在飞 6 → exit 1 OVER_ISSUE_GLOBAL', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2].map((i) => glbEv(`A${i}`, 'acquire', i)),
      ...[3, 4, 5].map((i) => glbEv(`A${i - 3}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [
      ...[0, 1, 2].map((i) => glbEv(`B${i}`, 'acquire', i)),
      ...[9, 10, 11].map((i) => glbEv(`B${i - 9}`, 'release', i)),
    ] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /OVER_ISSUE_GLOBAL inFlight=6/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-08 分时执行 ≤4 → exit 0 且 OK rules=2', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2].map((i) => glbEv(`A${i}`, 'acquire', i)),
      ...[3, 4, 5].map((i) => glbEv(`A${i - 3}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [
      ...[6, 7, 8].map((i) => glbEv(`B${i - 6}`, 'acquire', i)),
      ...[9, 10, 11].map((i) => glbEv(`B${i - 9}`, 'release', i)),
    ] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /^OK rules=2/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-09 阈值：全局峰值 4 通过、5 失败', () => {
  const okRoot = twoRuleRoot()
  try {
    writeSched(okRoot, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A2', 'acquire', 1), glbEv('A1', 'release', 4), glbEv('A2', 'release', 5)] })
    writeSched(okRoot, 'b', { events: [glbEv('B1', 'acquire', 0), glbEv('B2', 'acquire', 1), glbEv('B1', 'release', 6), glbEv('B2', 'release', 7)] })
    const ok = verifyGlobal(okRoot)
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.match(ok.stdout, /peak=4/)
  } finally { rmSync(okRoot, { recursive: true, force: true }) }

  const badRoot = twoRuleRoot()
  try {
    writeSched(badRoot, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A2', 'acquire', 1), glbEv('A1', 'release', 4), glbEv('A2', 'release', 5)] })
    writeSched(badRoot, 'b', { events: [glbEv('B1', 'acquire', 0), glbEv('B2', 'acquire', 1), glbEv('B3', 'acquire', 2), glbEv('B1', 'release', 6), glbEv('B2', 'release', 7), glbEv('B3', 'release', 8)] })
    const bad = verifyGlobal(badRoot)
    assert.equal(bad.status, 1, `${bad.stdout}${bad.stderr}`)
    assert.match(bad.stdout, /OVER_ISSUE_GLOBAL inFlight=5/)
  } finally { rmSync(badRoot, { recursive: true, force: true }) }
})

test('TC-GLB-10 同一时刻 release+acquire 先释放，4 并发不误判', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2, 3].map((i) => glbEv(`A${i}`, 'acquire', i)),
      glbEv('A0', 'release', 10),
      ...[11, 12, 13].map((i) => glbEv(`A${i - 10}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 10), glbEv('B1', 'release', 14)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /peak=4/)
    assert.doesNotMatch(r.stdout, /OVER_ISSUE_GLOBAL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-11 同一 sessionId 跨 rule 合法，不判重复', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('S1', 'acquire', 0), glbEv('S1', 'release', 3)] })
    writeSched(root, 'b', { events: [glbEv('S1', 'acquire', 1), glbEv('S1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /^OK rules=2/m)
    assert.doesNotMatch(r.stdout, /UNPAIRED_RELEASE|UNCLOSED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-12 全局有未闭合 acquire → exit 1 UNCLOSED', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('A1', 'acquire', 0)] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /UNCLOSED a\|A1\|exec/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-13 逗号 / 空格 / 空项均按 2 条 rule 处理', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A1', 'release', 1)] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 2), glbEv('B1', 'release', 3)] })
    for (const rules of ['a, b', 'a,,b']) {
      const r = verifyGlobal(root, rules)
      assert.equal(r.status, 0, `${rules}: ${r.stdout}${r.stderr}`)
      assert.match(r.stdout, /^OK rules=2/m)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-14 --rules 与 --rule 同给 → exit 2 互斥', () => {
  const root = twoRuleRoot()
  try {
    const r = exec('verify-scheduling', '--rules', 'a,b', '--rule', 'a', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /互斥/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── TC-DOC：SKILL 命令表 / 失败补步表 / 降级线（D-02）──
const docLines = readFileSync(join(REPO, 'skills', 'rule-eval', 'SKILL.md'), 'utf8').split(/\r?\n/)
/** 切表格行单元格：保留 `\|` 转义，不把单元格内竖线当分隔 */
const splitCells = (line) => {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  const out = []
  let cur = ''
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i += 1; continue }
    if (ch === '|') { out.push(cur); cur = ''; continue }
    cur += ch
  }
  out.push(cur)
  return out
}
const failureRows = (() => {
  const start = docLines.findIndex((l) => l.trim() === '| 报错含 | 回退动作 |')
  const rows = []
  for (let i = start + 2; i >= 0 && i < docLines.length && docLines[i].trim().startsWith('|'); i += 1) rows.push(docLines[i])
  return rows
})()
const degradedSection = () => docLines.slice(
  docLines.findIndex((l) => l.trim() === '### 4 槽上限与降级线'),
  docLines.findIndex((l, i) => i > docLines.findIndex((x) => x.trim() === '### 4 槽上限与降级线') && /^### /.test(l)),
).join('\n')

test('TC-DOC-01 命令表 verify-scheduling 行同时含 --rule 与 --rules', () => {
  const row = docLines.find((l) => l.startsWith('| `rule-exec verify-scheduling`'))
  assert.ok(row, '缺 verify-scheduling 命令表行')
  assert.match(row, /--rules/)
  assert.match(row, /--rule/)
})

test('TC-DOC-02 失败补步表含 OVER_ISSUE_GLOBAL 行', () => {
  assert.ok(failureRows.some((l) => /^\|\s*`?OVER_ISSUE_GLOBAL`?\s*\|/.test(l)), '缺 OVER_ISSUE_GLOBAL 补步行')
})

test('TC-DOC-03 失败补步表所有数据行两列', () => {
  assert.ok(failureRows.length > 0)
  for (const row of failureRows) assert.equal(splitCells(row).length, 2, `列数不一致：${row}`)
})

test('TC-DOC-04 OVER_ISSUE_GLOBAL 行的回退动作可执行', () => {
  const row = failureRows.find((l) => /^\|\s*`?OVER_ISSUE_GLOBAL`?\s*\|/.test(l))
  assert.ok(row)
  assert.match(splitCells(row)[1], /verify-scheduling/)
})

test('TC-DOC-05 降级线节写明不传 --queued', () => {
  assert.match(degradedSection(), /不传 `--queued`/)
})

// ── TC-BUD：派发侧预算门（FR-07）──
const budgetSlotFixture = (spent, limit = 50) => {
  const { root, execDir } = slotCliRoot()
  const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
  mkdirSync(reportDir, { recursive: true })
  writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit, spent, warnedAt: null, entries: [{ sessionId: 'W1', credits: spent }] }))
  return { root, execDir }
}
const devItems = (execDir) => (existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : [])

test('TC-BUD-04 slot-acquire 超预算 exit 2 且不动账本', () => {
  const { root, execDir } = budgetSlotFixture(50)
  try {
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_EXCEEDED: 已用 50 ≥ 上限 50/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-07 spent=49.9 放行、spent=50 拦截', () => {
  const under = budgetSlotFixture(49.9)
  try {
    assert.equal(slotAcq(under.root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    assert.ok(existsSync(join(under.execDir, 'scheduling.json')))
  } finally { rmSync(under.root, { recursive: true, force: true }) }

  const over = budgetSlotFixture(50)
  try {
    const r = slotAcq(over.root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_EXCEEDED/)
  } finally { rmSync(over.root, { recursive: true, force: true }) }
})

// ── TC-SLOT：槽位与账本不变量 ──
test('TC-SLOT-01 满 4 后第 5 个 exit 3，落 reject 且 active/peak 不变', () => {
  const { root, execDir } = slotCliRoot()
  try {
    for (const s of ['S1', 'S2', 'S3', 'S4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    const fifth = slotAcq(root, '--session-id', 'S5', '--kind', 'exec')
    assert.equal(fifth.status, 3, `${fifth.stdout}${fifth.stderr}`)
    assert.match(fifth.stderr, /SLOTS_FULL: 4 个槽位已满/)
    const st = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    assert.equal(st.active.length, 4)
    assert.equal(st.peak, 4)
    assert.equal(st.events[st.events.length - 1].action, 'reject')
    assert.equal(st.events[st.events.length - 1].sessionId, 'S5')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-02 同 (sessionId,kind) 未 release 再占 exit 2', () => {
  const { root } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    const again = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(again.status, 2, `${again.stdout}${again.stderr}`)
    assert.match(again.stderr, /SESSION_ACTIVE: S1\/exec 已在槽位中/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-03 同对象本轮第 3 次占槽 exit 2 REDISPATCH_LIMIT', () => {
  const { root } = slotCliRoot()
  try {
    for (let i = 0; i < 2; i += 1) {
      assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
      assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    }
    const third = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(third.status, 2, `${third.stdout}${third.stderr}`)
    assert.match(third.stderr, /REDISPATCH_LIMIT/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-04 未占槽直接 release exit 2', () => {
  const { root } = slotCliRoot()
  try {
    const r = slotRel(root, '--session-id', 'X1', '--outcome', 'ok')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /未找到活跃槽位：X1/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-05 账本坏 JSON → exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeFileSync(join(execDir, 'scheduling.json'), '{bad json')
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本损坏/)
    assert.match(r.stderr, /不是合法 JSON/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-06 账本结构不合规 → exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [] }))
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /结构不合规（需 limit\/active\/peak\/events）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-07 历史事件缺 roundId，单 rule 校验不受影响', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [winEv('S1', 'acquire', 0), winEv('S1', 'release', 1)], 1)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /OK events=2 sessions=1 peak=1/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-08 新鲜锁 → 重试后 exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    mkdirSync(join(execDir, 'scheduling.lock'))
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本被占用/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-09 陈旧锁（>30s）→ 清理后占槽成功', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const lock = join(execDir, 'scheduling.lock')
    mkdirSync(lock)
    const old = new Date(Date.now() - 40000)
    utimesSync(lock, old, old)
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(existsSync(lock), false)
    assert.equal(JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8')).events.filter((e) => e.action === 'acquire').length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── TC-TMO：单会话超时线（FR-08）──
const ageActive = (execDir, sessionId, ms) => {
  const file = join(execDir, 'scheduling.json')
  const st = JSON.parse(readFileSync(file, 'utf8'))
  const ent = st.active.find((a) => a.sessionId === sessionId)
  assert.ok(ent, `活动槽位缺 ${sessionId}`)
  ent.startedAt = new Date(Date.now() - ms).toISOString()
  writeFileSync(file, JSON.stringify(st))
}

test('TC-TMO-01 exec 超时线 135000ms：130s 不报、140s 报', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    ageActive(execDir, 'S1', 130000)
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    assert.equal(devItems(execDir).some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    ageActive(execDir, 'S2', 140000)
    assert.equal(slotRel(root, '--session-id', 'S2', '--outcome', 'ok').status, 0)
    const item = devItems(execDir).find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'exec')
    assert.equal(item.expectedMs, 135000)
    assert.ok(item.elapsedMs > 135000)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-TMO-02 replay 超时线 67500ms：60s 不报、70s 报', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'P1', '--kind', 'replay').status, 0)
    ageActive(execDir, 'P1', 60000)
    assert.equal(slotRel(root, '--session-id', 'P1', '--outcome', 'ok').status, 0)
    assert.equal(devItems(execDir).some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'P2', '--kind', 'replay').status, 0)
    ageActive(execDir, 'P2', 70000)
    assert.equal(slotRel(root, '--session-id', 'P2', '--outcome', 'ok').status, 0)
    const item = devItems(execDir).find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'replay')
    assert.equal(item.expectedMs, 67500)
    assert.ok(item.elapsedMs > 67500)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-TMO-03 四条超时线常量与 ×1.5 口径', () => {
  assert.deepEqual(SESSION_EXPECTED_MS, { understanding: 315000, exec: 135000, replay: 67500, stability: 135000 })
})

// ── TC-CHK：整批回归与检查接线 ──
test('TC-CHK-01 既有 verify-scheduling 用例整组仍全绿', () => {
  // 锚定 ^verify-scheduling：只跑既有的 4 条，避免匹配到本用例名而自我递归；
  // 清掉 NODE_TEST_CONTEXT：否则子进程被当成测试 worker，不输出 TAP 汇总
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern', '^(verify-scheduling|slot-acquire --queued)', join(HERE, 'rule-exec.test.mjs')], { cwd: REPO, encoding: 'utf8', env })
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  assert.match(r.stdout, /# fail 0/)
  assert.match(r.stdout, /# tests 5/)
})

test('TC-CHK-02 全量检查接线：check-all 跑测试且以固定串收尾', () => {
  // 不在测试内递归调用 npm run check（会再次运行本文件形成自调用）；全量由执行轮显式跑并用输出取证
  const checkAll = readFileSync(join(REPO, 'scripts', 'check-all.mjs'), 'utf8')
  assert.match(checkAll, /check 全部通过/)
  assert.match(checkAll, /\.test\.mjs|test\b/)
  assert.ok(existsSync(join(HERE, 'rule-exec.test.mjs')))
  assert.ok(existsSync(join(HERE, 'rule-report.test.mjs')))
})

// ── 交接件（spec 2026-11-25-rule-eval-handoff-contract FR-01）────────────────

const execCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
const headLines = (file, n) => readFileSync(file, 'utf8').split(/\r?\n/).slice(0, n)

test('TC-HAND-01/07：exec-prompt --handoff 产出两件；--out 与任务书内容一致', () => {
  const { root, execDir } = tempExec()
  try {
    const h = join(root, 'handoff')
    const out = join(root, 'prompt.md')
    const r = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--out', out, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.ok(existsSync(join(h, 'task.md')))
    assert.ok(existsSync(join(h, 'elements.json')))
    assert.deepEqual(readdirSync(h).sort(), ['elements.json', 'task.md'])
    assert.ok(headLines(join(h, 'task.md'), 5).includes('统计规则文件数'))
    assert.ok(headLines(join(h, 'task.md'), 5).some((l) => l.includes(join(h, 'elements.json'))))
    assert.match(readFileSync(out, 'utf8'), /## 作答格式/)
    assert.match(r.stdout, /exec-prompt demo\/T01 → /)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-02：stability-prompt --handoff 产出两件', () => {
  const { root } = tempExec()
  try {
    const h = join(root, 'hs')
    const r = execCli(['stability-prompt', '--rule', 'demo', '--task', 'T01', '--variant', 'v1', '--model', 'm', '--handoff', h, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readdirSync(h).sort(), ['elements.json', 'task.md'])
    assert.ok(headLines(join(h, 'task.md'), 5).includes('统计规则文件数'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-03：replay-input --handoff 产出三件，input.md 与 stdout 一致', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr')
    const r = execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readdirSync(h).sort(), ['input.md', 'replay-items.json', 'task.md'])
    assert.equal(readFileSync(join(h, 'input.md'), 'utf8'), r.stdout)
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(h, 'replay-items.json'), 'utf8'))), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-12：replay-input 交接件落点被目录占位 → exit 2 且零交接件', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr-blocked')
    mkdirSync(join(h, 'input.md'), { recursive: true })
    const r = execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    assert.equal(r.status, 2, r.stderr)
    assert.match(r.stderr, /交接件落点不是文件/)
    assert.equal(existsSync(join(h, 'task.md')), false)
    assert.equal(existsSync(join(h, 'replay-items.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-06/08/09/13：缺省零新文件、目录非法 exit 2、任务为空 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const before = readdirSync(execDir).sort()
    const plain = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root])
    assert.equal(plain.status, 0, plain.stderr)
    assert.deepEqual(readdirSync(execDir).sort(), before)

    const asFile = join(root, 'not-a-dir')
    writeFileSync(asFile, 'x')
    const bad = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--handoff', asFile, '--root', root])
    assert.equal(bad.status, 2)
    assert.equal(readFileSync(asFile, 'utf8'), 'x')

    const tasks = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    tasks.tasks[0].task = ''
    writeFileSync(join(execDir, 'tasks.json'), JSON.stringify(tasks))
    const empty = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--handoff', join(root, 'he'), '--root', root])
    assert.equal(empty.status, 2)
    assert.equal(existsSync(join(root, 'he', 'task.md')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 空骨架预检 --check（spec 2026-11-25-rule-eval-handoff-contract FR-02）─────

const fillSkeleton = (file) => {
  const data = JSON.parse(readFileSync(file, 'utf8'))
  for (const k of Object.keys(data)) {
    if (k === '_hint' || k === 'formatSpecSha') continue
    data[k] = k === 'hasNumbers' || k === 'lookupHit' ? false : 'v'
  }
  writeFileSync(file, JSON.stringify(data, null, 2))
}

const checkElements = (root, file) => execCli(['record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--session-id', 'S1', '--elements', file, '--check', '--root', root])

test('TC-CHK-01/02/03/04/05/16：elements 预检五态 + 不要求开工', () => {
  const { root, execDir } = tempExec()
  try {
    const h = join(root, 'h')
    execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    const skeleton = join(h, 'elements.json')

    const before = readdirSync(execDir).sort()
    const empty = checkElements(root, skeleton)
    assert.equal(empty.status, 2)
    assert.match(empty.stderr, /未填/)

    const unknown = join(root, 'unknown.json')
    writeFileSync(unknown, JSON.stringify({ ...JSON.parse(readFileSync(skeleton, 'utf8')), extraKey: 1 }))
    assert.equal(checkElements(root, unknown).status, 2)

    const badType = join(root, 'bad-type.json')
    fillSkeleton(skeleton)
    writeFileSync(badType, JSON.stringify({ ...JSON.parse(readFileSync(skeleton, 'utf8')), hasNumbers: 'true' }))
    assert.equal(checkElements(root, badType).status, 2)

    const broken = join(root, 'broken.json')
    writeFileSync(broken, '{')
    assert.equal(checkElements(root, broken).status, 2)

    rmSync(join(execDir, 'eval-run.json'))
    const ok = checkElements(root, skeleton)
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /^check ok：/)
    assert.deepEqual(readdirSync(execDir).sort(), before.filter((f) => f !== 'eval-run.json'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-CHK-06/07：行式 elements 合规通过与缺指纹拒绝', () => {
  const { root } = tempExec()
  try {
    const lines = ['hasNumbers: false', 'lookupHit: false', 'numbersCommand: n/a', 'missReport: n/a', 'anchor: rules/demo.md:1', 'commandOutputFirstLine: x', 'anchorQuote: demo', 'applicability: 全仓', 'target: 统计规则文件数？', 'claimSubject: 规则文件数', 'claimValue: 3', 'authorization: n/a', `format-spec-sha: ${formatSpecSha()}`]
    const file = join(root, 'elements.txt')
    writeFileSync(file, `${lines.join('\n')}\n`)
    const ok = checkElements(root, file)
    assert.equal(ok.status, 0, ok.stderr)
    writeFileSync(file, `${lines.slice(0, -1).join('\n')}\n`)
    const noSha = checkElements(root, file)
    assert.equal(noSha.status, 2)
    assert.match(noSha.stderr, /format-spec-sha/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-CHK-08/09/10/13/14/19：replay 预检与互斥', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr')
    execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    const file = join(h, 'replay-items.json')
    writeFileSync(file, JSON.stringify(replayItems(), null, 2))
    const base = ['replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'S1', '--items-file', file, '--check', '--root', root]
    const ok = execCli(base)
    assert.equal(ok.status, 0, ok.stderr)

    writeFileSync(file, JSON.stringify({ ...replayItems(), o1: { status: 'done' } }))
    assert.equal(execCli(base).status, 2)

    const missing = replayItems()
    delete missing.o6
    writeFileSync(file, JSON.stringify(missing))
    assert.equal(execCli(base).status, 2)

    assert.equal(execCli([...base, '--items', '{}']).status, 2)

    writeFileSync(file, JSON.stringify(replayItems()))
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({ replays: [] }))
    assert.equal(execCli([...base, '--file', batch]).status, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-CHK-17/18：三次失败零副作用；非 check 仍 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    seedReplays(execDir, [runId])
    const before = ['runs', 'replays', 'submissions'].map((d) => readdirSync(join(execDir, d), { recursive: true }).length)
    const h = join(root, 'h')
    execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    const bad = join(root, 'bad.json')
    writeFileSync(bad, JSON.stringify({ ...JSON.parse(readFileSync(join(h, 'elements.json'), 'utf8')), hasNumbers: 'x' }))
    assert.equal(checkElements(root, join(h, 'elements.json')).status, 2)
    assert.equal(checkElements(root, bad).status, 2)
    const after = ['runs', 'replays', 'submissions'].map((d) => readdirSync(join(execDir, d), { recursive: true }).length)
    assert.deepEqual(after, before)

    fillSkeleton(join(h, 'elements.json'))
    const data = JSON.parse(readFileSync(join(h, 'elements.json'), 'utf8'))
    delete data.target
    writeFileSync(join(h, 'elements.json'), JSON.stringify(data))
    const noCheck = execCli(['record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--session-id', 'S1', '--elements', join(h, 'elements.json'), '--root', root])
    assert.equal(noCheck.status, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 复述 attempt 位（spec FR-04）────────────────────────────────────────────

test('TC-ATT-01/02/05：同 (run, replayer) 连提交落 attempt-1/2，读侧只取最新', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const first = recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    const second = recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S2', items: replayItems() }, { execDir })
    assert.equal(first.replay.attempt, 1)
    assert.equal(second.replay.attempt, 2)
    assert.equal(existsSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-1.json')), true)
    assert.equal(existsSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-2.json')), true)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.attempt, 2)
    assert.equal(got[0].replay.outcome, 'accepted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-ATT-06/07/08/15：旧平铺读作 attempt 1；新目录存在时不双读、不改旧文件', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const flatDir = join(execDir, 'replays', 'test-model')
    mkdirSync(flatDir, { recursive: true })
    const flat = join(flatDir, `${runId}-R1.json`)
    writeFileSync(flat, JSON.stringify({ runId, replayerId: 'R1', items: replayItems(), sessionId: 'S1' }))
    const legacyOnly = readRunReplays(execDir, runId)
    assert.equal(legacyOnly.length, 1)
    assert.equal(legacyOnly[0].replay.attempt, 1)
    assert.equal(legacyOnly[0].replay.outcome, 'accepted')

    writeFileSync(join(flatDir, `${runId}-R2.json`), JSON.stringify({ runId, replayerId: 'R2', items: replayItems(), sessionId: 'S2' }))
    recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S3', items: replayItems() }, { execDir })
    const both = readRunReplays(execDir, runId)
    assert.equal(both.length, 1, '目录级：新目录存在则平铺不读')
    assert.equal(both[0].replay.replayerId, 'R1')
    assert.equal(JSON.parse(readFileSync(flat, 'utf8')).attempt, undefined, '旧平铺不被改写')
    assert.equal(existsSync(flat), true)

    // 回归：根层与模型层旧平铺并存时，模型层优先（不得反转成根层优先）
    const otherId = 'T01-99'
    writeFileSync(join(execDir, 'replays', `${otherId}-R1.json`), JSON.stringify({ runId: otherId, replayerId: 'R1', items: replayItems(), sessionId: 'ROOT' }))
    writeFileSync(join(flatDir, `${otherId}-R1.json`), JSON.stringify({ runId: otherId, replayerId: 'R1', items: replayItems(), sessionId: 'MODEL' }))
    const legacyPair = readRunReplays(execDir, otherId)
    assert.equal(legacyPair.length, 1)
    assert.equal(legacyPair[0].replay.sessionId, 'MODEL')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-ATT-11/12/13：judge 遇 rejected 记失败并数 replayAttempts；不再报复述已存在', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const runId = runIds[0]
    writeFileSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-2.json'), JSON.stringify({ runId, replayerId: 'R1', items: replayItems(), sessionId: 'S9', attempt: 2, outcome: 'rejected', reasons: ['o1 status 不一致'] }))
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const entry = out.manifest.tasks.T01.models['test-model']
    assert.ok(JSON.stringify(entry.runs.flatMap((r) => r.reasons)).includes('replay rejected'))
    assert.equal(entry.replayAttempts[runId], 4)
    assert.equal(entry.replayAttempts[runIds[1]], 3)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-ATT-09/10：ab 读新布局；键集合对不齐 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base')
    const cand = join(execDir, 'ab-cand')
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const dir of [base, cand]) {
      for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
        const p = join(dir, 'test-model', runId, rid)
        mkdirSync(p, { recursive: true })
        for (const n of [1, 2]) writeFileSync(join(p, `attempt-${n}.json`), JSON.stringify({ runId, replayerId: rid, items, attempt: n, outcome: 'accepted' }))
      }
    }
    const out = join(root, 'ab.json')
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--items', 'o2,o3', '--out', out)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(JSON.parse(readFileSync(out, 'utf8')).pairs, 9)

    rmSync(join(cand, 'test-model', runIds[0], 'R1'), { recursive: true, force: true })
    const bad = abCli(root, '--baseline', base, '--candidate', cand, '--items', 'o2,o3', '--out', join(root, 'ab2.json'))
    assert.equal(bad.status, 2)
    assert.match(bad.stderr, /ab 配对缺失：/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── 稳定性比较器与预注册（spec FR-05）──────────────────────────────────────

const writeStabilityRun = (execDir, id, over) => {
  const dir = join(execDir, 'runs', 'm')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ runId: id, taskId: 'T01', specVersion: 'v2', executorId: `E-${id}`, sessionId: `S-${id}`, answer: answer(over) }, null, 2))
}

const verdictCli = (root, runs, ...extra) => spawnSync(process.execPath, [CLI, 'stability-verdict', '--rule', 'demo', '--task', 'T01', '--runs', runs, ...extra, '--root', root], { encoding: 'utf8' })

test('TC-STAB-04/05/06/15：只差命令写法全 pass；差材料字段该份 fail；输出幂等', () => {
  const { root, execDir } = tempExec()
  try {
    writeStabilityRun(execDir, 'T01-01', { numbersCommand: 'a' })
    writeStabilityRun(execDir, 'T01-02', { numbersCommand: 'b' })
    writeStabilityRun(execDir, 'T01-03', { numbersCommand: 'c' })
    const ok = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(ok.status, 0, ok.stderr)
    const out = JSON.parse(ok.stdout)
    assert.deepEqual(out.map((x) => x.verdict), ['pass', 'pass', 'pass'])
    assert.equal(out[0].variant, 'v1')

    writeStabilityRun(execDir, 'T01-03', { claimValue: '2. 只给一个出处' })
    const bad = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(bad.status, 1)
    const badOut = JSON.parse(bad.stdout)
    assert.equal(badOut[2].verdict, 'fail')
    assert.equal(badOut[2].diffs[0].field, 'claimValue')

    const a1 = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    const a2 = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(a1.stdout, a2.stdout)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-STAB-16：--sessions 绑定 stability 会话后，verdict 输出可直接喂 judge', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    for (const sid of ['V1', 'V2', 'V3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', sid, '--kind', 'stability', '--root', root).status, 0)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,V2').status, 2)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,V1,V3').status, 2)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,v 2,V3').status, 2)
    const v = verdictCli(root, runIds.join(','), '--sessions', 'V1,V2,V3', '--json')
    assert.equal(v.status, 0, v.stderr)
    assert.deepEqual(JSON.parse(v.stdout).map((x) => x.sessionId), ['V1', 'V2', 'V3'])
    const file = join(root, 'stability.json')
    writeFileSync(file, v.stdout)
    const j = exec('judge', '--rule', 'demo', '--task', 'T01', '--model', 'test-model', '--stability-file', file, '--root', root)
    assert.equal(j.status, 0, `${j.stdout}${j.stderr}`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-STAB-07/08/09/10/14：参数门、绑定校验与 judge 可消费', () => {
  const { root, execDir } = tempExec()
  try {
    writeStabilityRun(execDir, 'T01-01', {})
    writeStabilityRun(execDir, 'T01-02', {})
    writeStabilityRun(execDir, 'T01-03', {})
    assert.equal(verdictCli(root, 'T01-01,T01-02').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-01,T01-02').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-02,T01-99').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-02,T01-03').status, 0)
    const out = JSON.parse(verdictCli(root, 'T01-01,T01-02,T01-03', '--json').stdout)
    const file = join(root, 'stability.json')
    writeFileSync(file, JSON.stringify(out))
    for (const x of out) for (const k of ['variant', 'verdict', 'sessionId']) assert.ok(k in x)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
