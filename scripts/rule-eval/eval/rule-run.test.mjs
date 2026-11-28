// 运行/判定/状态机测试（spec §3.3 / §3.4 / §4.4–§4.6）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { countAttempts, computeStatus, judgeQuestion, migrateRule, migrateRunIds, normalizeAnswer, parseBool, recordRun, scoreUnderstanding, statusReport } from './rule-run.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-run.mjs')
const EXEC_CLI = join(HERE, 'rule-exec.mjs')
const QUESTION = { id: 'C01', answer: ['C', 'E'], gate: { status: 'pass' } }

let seq = 0
const run = (over = {}) => ({
  questionId: 'C01',
  answer: ['C', 'E'],
  confidence: '确定',
  changed: false,
  grounding: [],
  attemptKind: 'normal',
  contextId: `ctx-${++seq}`,
  sessionId: 'S1',
  ...over,
})
const statusOf = (runs, over = {}, opts = {}) => computeStatus(runs, { ...QUESTION, ...over }, opts)

/** 造一个临时 understanding 目录（按 CLI 的 <root>/data/docgen/models/rules/jsons/<rule>/understanding 布局），供 record / judge / status 落盘测试 */
function tempUnderstanding(cases = [QUESTION]) {
  const dir = mkdtempSync(join(tmpdir(), 'rule-run-'))
  const understanding = join(dir, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding')
  mkdirSync(understanding, { recursive: true })
  writeFileSync(join(understanding, 'questions.json'), JSON.stringify({ rule: 'demo', cases }, null, 2))
  return { root: dir, understanding }
}

test('token 折算：promptChars 只计题面可见字段，不含答案键；tokenEstimate 自洽', () => {
  const q = { ...QUESTION, question: '题面正文', options: ['A', 'B'], rationale: '不公开理由', grounding: ['output/rules/demo.md:1'], wrong_marks: { A: '错' } }
  const { root, understanding } = tempUnderstanding([q])
  try {
    const { run: r } = recordRun('demo', 'C01', run(), { understanding })
    assert.equal(r.promptChars, '题面正文\n["A","B"]'.length)
    assert.ok(r.promptChars < JSON.stringify(q).length, '整条 case 含答案键，不得计入')
    assert.equal(r.completionChars, JSON.stringify({ answer: ['C', 'E'], confidence: '确定', changed: false, readings: [], suggestion: '' }).length)
    assert.equal(r.tokenEstimate, Math.ceil((r.promptChars + r.completionChars) / 4))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('理解度计分：叶过 ⇔ 覆盖该叶的每道适用题都 pass；na/unknown 不稀释分母', () => {
  const leaves = { leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }, { leafId: 'L-C' }, { leafId: 'L-D' }] }
  const questions = {
    cases: [
      { id: 'Q1', covers: ['L-A'] },
      { id: 'Q2', covers: ['L-B'] },
      { id: 'Q3', covers: ['L-B'] },
      { id: 'Q4', covers: ['L-C'] },
      { id: 'Q5', covers: ['L-D'] },
      { id: 'Q6', covers: ['L-A'] },
    ],
  }
  const manifest = {
    skipped: ['Q6'],
    questions: {
      Q1: { status: 'pass' },
      Q2: { status: 'pass' },
      Q3: { status: 'failed' },
      Q4: { status: 'out-of-spec' },
      Q5: { status: 'blocked-gate' },
    },
  }
  const s = scoreUnderstanding(manifest, questions, leaves)
  assert.equal(s.leaves['L-A'].state, 'pass', 'Q6 被 skipped，不影响叶 A')
  assert.equal(s.leaves['L-B'].state, 'fail', '一叶两题，任一 failed 即不过')
  assert.deepEqual(s.leaves['L-B'].failingIds, ['Q3'])
  assert.equal(s.leaves['L-C'].state, 'na', 'out-of-spec 题不参与')
  assert.equal(s.leaves['L-D'].state, 'na', '机制阻塞题不参与 → 叶无适用题')
  assert.deepEqual([s.passed, s.failed, s.na, s.unknown, s.applicable], [1, 1, 2, 0, 2])
  assert.equal(s.rate, 0.5)
})

test('理解度计分：缺题条目 = 叶未判定；全无适用叶 → rate null', () => {
  const leaves = { leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] }
  const questions = { cases: [{ id: 'Q1', covers: ['L-A'] }, { id: 'Q2', covers: ['L-B'] }] }
  const partial = scoreUnderstanding({ questions: { Q1: { status: 'pass' } } }, questions, leaves)
  assert.equal(partial.leaves['L-A'].state, 'pass')
  assert.equal(partial.leaves['L-B'].state, 'unknown')
  assert.deepEqual([partial.passed, partial.failed, partial.na, partial.unknown, partial.applicable], [1, 0, 0, 1, 1])
  assert.equal(partial.rate, 1, 'unknown 叶不进分母，但单独计数')

  const none = scoreUnderstanding({ skipped: ['Q1', 'Q2'], questions: {} }, questions, leaves)
  assert.equal(none.rate, null)
  assert.equal(none.na, 2)
})

test('理解度计分：叶无显式 covers 时按 dependsOn 域回退，与 matrix 覆盖率同口径', () => {
  const leaves = { leaves: [{ leafId: 'L-A', domain: 'D-锚' }, { leafId: 'L-B', domain: 'D-数字' }] }
  const questions = {
    cases: [
      { id: 'Q1', dependsOn: ['D-锚'] },
      { id: 'Q2', covers: ['L-B'], dependsOn: ['D-数字'] },
      { id: 'Q3', dependsOn: ['D-数字'] },
    ],
  }
  const manifest = { questions: { Q1: { status: 'pass' }, Q2: { status: 'pass' }, Q3: { status: 'failed' } } }
  const s = scoreUnderstanding(manifest, questions, leaves)
  assert.deepEqual(s.leaves['L-A'].questionIds, ['Q1'], '无显式 covers → 按 domain 回退')
  assert.equal(s.leaves['L-A'].state, 'pass')
  assert.deepEqual(s.leaves['L-B'].questionIds, ['Q2'], '有显式 covers → 不并入同域题 Q3')
  assert.equal(s.leaves['L-B'].state, 'pass')
  assert.deepEqual([s.passed, s.failed, s.na, s.unknown, s.applicable], [2, 0, 0, 0, 2])
})

test('judge 落盘 understandingScore：两叶两题，一过一不过 → 1/2（按模型派生，挂 manifest.models.<modelId>）', () => {
  const cases = [
    { id: 'C01', answer: ['C'], covers: ['L-A'], gate: { status: 'pass' } },
    { id: 'C02', answer: ['C'], covers: ['L-B'], gate: { status: 'pass' } },
  ]
  const { root, understanding } = tempUnderstanding(cases)
  try {
    writeFileSync(join(understanding, 'leaves.json'), JSON.stringify({ rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] }))
    writeFileSync(join(understanding, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v2', questions: {}, statusCounts: {} }))
    for (const [i] of ['x', 'y', 'z'].entries()) {
      recordRun('demo', 'C01', { ...run({ contextId: `c01-${i}`, sessionId: `S${i + 1}` }), answer: ['C'] }, { understanding })
      recordRun('demo', 'C02', { ...run({ contextId: `c02-${i}`, sessionId: `S${i + 1}` }), answer: ['E'] }, { understanding })
    }
    judgeQuestion('demo', 'C01', { understanding })
    const out = judgeQuestion('demo', 'C02', { understanding })
    assert.equal(out.manifest.questions.C01.models.unknown.status, 'pass')
    assert.equal(out.manifest.questions.C02.models.unknown.status, 'failed')
    assert.equal(out.manifest.understandingScore, undefined, '顶层混算分已让位给按模型派生')
    assert.deepEqual([out.manifest.models.unknown.understandingScore.passed, out.manifest.models.unknown.understandingScore.failed], [1, 1])
    assert.equal(out.manifest.models.unknown.understandingScore.rate, 0.5)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('normalizeAnswer：多选排序去重后比较', () => {
  assert.equal(normalizeAnswer(['E', 'C', 'C']), normalizeAnswer(['C', 'E']))
  assert.notEqual(normalizeAnswer(['C']), normalizeAnswer(['C', 'E']))
})

test('pass：3/3 一致且等于键、无人改判（信心不否决）', () => {
  assert.equal(statusOf([run(), run({ answer: ['E', 'C'] }), run()]).status, 'pass')
  // 犹豫只作观察项：一致且等于键仍 pass，并带 hesitant=true
  const hesitant = statusOf([run(), run({ confidence: '犹豫' }), run()])
  assert.equal(hesitant.status, 'pass')
  assert.equal(hesitant.hesitant, true)
})

test('run 不足 3 份不判 pass', () => {
  const result = statusOf([run(), run()])
  assert.equal(result.status, null)
  assert.match(result.reasons[0], /不足 3 份/)
})

test('3/3 不一致 / 偏离键 / 改判均不判 pass', () => {
  assert.equal(statusOf([run(), run(), run({ answer: ['C'] })]).status, 'failed')
  assert.equal(statusOf([run({ answer: ['C'] }), run({ answer: ['C'] }), run({ answer: ['C'] })]).status, 'failed')
  assert.equal(statusOf([run(), run({ changed: true }), run()]).status, 'failed')
})

test('key-disputed：3 份同句同读法且与键冲突；无同句证据则不算', () => {
  const disputed = () => run({ answer: ['C'], grounding: ['output/rules/x.md:7'] })
  assert.equal(computeStatus([disputed(), disputed(), disputed()], QUESTION).status, 'key-disputed')
  const noQuote = () => run({ answer: ['C'] })
  assert.equal(computeStatus([noQuote(), noQuote(), noQuote()], QUESTION).status, 'failed')
})

test('blocked-gate / 未校准 / out-of-spec 优先于四条判定', () => {
  const okRuns = [run(), run(), run()]
  assert.equal(statusOf(okRuns, { gate: { status: 'blocked-gate' } }).status, 'blocked-gate')
  assert.equal(statusOf(okRuns, { gate: undefined }).status, 'blocked-gate', '缺 gate 字段不得放行')
  assert.equal(statusOf(okRuns, {}, { calibrated: false }).status, '未校准')
  assert.equal(statusOf(okRuns, { outOfSpec: true }).status, 'out-of-spec')
})

test('3 份 run 的 contextId 必须互异，共用上下文判无效', () => {
  const shared = run({ contextId: 'ctx-same' })
  const result = statusOf([shared, shared, shared])
  assert.equal(result.status, null)
  assert.match(result.reasons[0], /contextId 必须互异/)
})

test('parseBool：大小写与 1/0；非法值直接报错', () => {
  assert.equal(parseBool('TRUE', 'changed'), true)
  assert.equal(parseBool('1', 'changed'), true)
  assert.equal(parseBool('False', 'changed'), false)
  assert.equal(parseBool('0', 'changed'), false)
  assert.throws(() => parseBool('yes', 'changed'), /必须是布尔值/)
})

test('消融 / 稳定性 / 规格连带重跑不计入 3 次预算', () => {
  const logs = [run({ attemptKind: 'normal' }), run({ attemptKind: 'ablation' }), run({ attemptKind: 'stability' }), run({ attemptKind: 'spec_cascade' }), run({ attemptKind: 'normal' }), run({ attemptKind: 'normal' })]
  assert.equal(countAttempts(logs), 3)
  assert.equal(computeStatus(logs, QUESTION).status, 'pass')
})

test('attempts 预算：当前 specVersion 只数 3 份；超过 3 份判失败', () => {
  const v3 = (ctx) => run({ specVersion: 'v3', contextId: ctx })
  const v2 = (ctx) => run({ specVersion: 'v2', contextId: ctx })
  const three = [v3('a'), v3('b'), v3('c')]
  assert.equal(countAttempts([...three, v2('d'), v2('e')], { specVersion: 'v3' }), 3)
  assert.equal(computeStatus([...three, v2('d')], QUESTION, { specVersion: 'v3' }).status, 'pass')
  const over = computeStatus([...three, v3('d')], QUESTION, { specVersion: 'v3' })
  assert.equal(over.status, 'failed')
  assert.match(over.reasons[0], /attempts 超 3/)
})

test('record：runId/attemptNo 递增，犹豫缺三件套直接拒绝', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const r1 = recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: 'ctx-1', sessionId: 'S1' }, { understanding })
    const r2 = recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: 'ctx-2', sessionId: 'S2' }, { understanding })
    assert.notEqual(r1.run.runId, r2.run.runId)
    assert.equal(r2.run.attemptNo, 2)
    assert.equal(JSON.parse(readFileSync(r1.file, 'utf8')).contextId, 'ctx-1')
    assert.throws(() => recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'normal', confidence: '犹豫', sessionId: 'S1' }, { understanding }), /三件套|originalSentence/)
    assert.throws(() => recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'unknown', sessionId: 'S1' }, { understanding }), /attempt-kind/)
    assert.throws(() => recordRun('demo', 'C99', { answer: ['C'], attemptKind: 'normal', sessionId: 'S1' }, { understanding }), /无此题/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('runId 去日期：部分删除不回填、全删回 01、占位跳号、99→100、legacy 混排（FR-01）', () => {
  const { root, understanding } = tempUnderstanding()
  const runsDir = join(understanding, 'runs', 'unknown')
  const put = (name, obj) => {
    mkdirSync(runsDir, { recursive: true })
    writeFileSync(join(runsDir, name), JSON.stringify(obj))
  }
  try {
    // 连续两次：01 / 02，不含 8 位日期
    const a = recordRun('demo', 'C01', run({ sessionId: 'S1' }), { understanding })
    const b = recordRun('demo', 'C01', run({ sessionId: 'S2' }), { understanding })
    assert.equal(a.run.runId, 'C01-01')
    assert.equal(b.run.runId, 'C01-02')
    assert.equal(/\d{8}/.test(a.file), false, '文件名不得含日期')

    // 部分删除：删 01，下一次 03（不回填空洞）
    rmSync(join(runsDir, 'C01-01.json'))
    assert.equal(recordRun('demo', 'C01', run({ sessionId: 'S3' }), { understanding }).run.runId, 'C01-03')

    // 占位文件：哨兵不参与 max 但占位 → 跳到下一个空位
    put('C01-04.json', { sentinel: 'keep' })
    assert.equal(recordRun('demo', 'C01', run({ sessionId: 'S4' }), { understanding }).run.runId, 'C01-05')
    assert.equal(readFileSync(join(runsDir, 'C01-04.json'), 'utf8'), JSON.stringify({ sentinel: 'keep' }))

    // 99 → 100：序号自然升 3 位
    put('C01-99.json', { runId: 'C01-99', questionId: 'C01', modelId: 'unknown', attemptKind: 'normal', attemptNo: 99, specVersion: 'v2' })
    assert.equal(recordRun('demo', 'C01', run({ sessionId: 'S5' }), { understanding }).run.runId, 'C01-100')

    // legacy 混排：先按 legacy 解析，再按新格式，下一次为现有 max+1
    put('C01-20261120-01.json', { runId: 'C01-20261120-01', questionId: 'C01', modelId: 'unknown', attemptKind: 'normal', attemptNo: 1, specVersion: 'v2' })
    const mixed = recordRun('demo', 'C01', run({ sessionId: 'S6' }), { understanding })
    assert.equal(mixed.run.runId, 'C01-101')

    // 不可解析文件名 → 偏差账，不参与 max
    put('C0!1-01.json', { runId: 'C0!1-01', questionId: 'C0!1', attemptKind: 'normal' })
    recordRun('demo', 'C01', run({ sessionId: 'S7' }), { understanding })
    const dev = JSON.parse(readFileSync(join(understanding, 'deviations.json'), 'utf8'))
    assert.ok(dev.items.some((x) => x.kind === 'run-id-unparseable' && x.file === 'C0!1-01'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-run-ids：dry-run 零落盘、迁移改名/重写、二次 no-op、冲突中止（AC-03）', () => {
  const { root, understanding } = tempUnderstanding()
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  const put = (p, obj) => {
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  const uRun = join(understanding, 'runs', 'unknown', 'C01-20261120-01.json')
  const eRun = join(execDir, 'runs', 'M1', 'T01-20261120-01.json')
  const replay = join(execDir, 'replays', 'M1', 'T01-20261120-01-R1.json')
  const sub = join(execDir, 'submissions', 'M1', 'v14--T01-E1-01.json')
  put(uRun, { runId: 'C01-20261120-01', questionId: 'C01', attemptNo: 1, specVersion: 'v14' })
  put(eRun, { runId: 'T01-20261120-01', taskId: 'T01', modelId: 'M1', attemptNo: 1, specVersion: 'v14' })
  put(replay, { runId: 'T01-20261120-01', taskId: 'T01', replayerId: 'R1', items: {} })
  put(sub, { submissionId: 'T01-E1-01', linkedRunId: 'T01-20261120-01' })
  put(join(understanding, 'manifest.json'), { questions: { C01: { models: { unknown: { runIds: ['C01-20261120-01'], statusEvidence: { pass: 'runs/unknown/C01-20261120-01.json' } } } } } })
  try {
    // dry-run：只打印，零落盘
    assert.doesNotThrow(() => migrateRunIds('demo', { root, dryRun: true }))
    assert.ok(existsSync(uRun), 'dry-run 不得改名')
    assert.equal(JSON.parse(readFileSync(join(understanding, 'manifest.json'), 'utf8')).questions.C01.models.unknown.runIds[0], 'C01-20261120-01')

    migrateRunIds('demo', { root, yes: true })
    assert.ok(existsSync(join(understanding, 'runs', 'unknown', 'C01-01.json')))
    assert.equal(JSON.parse(readFileSync(join(understanding, 'runs', 'unknown', 'C01-01.json'), 'utf8')).runId, 'C01-01')
    assert.ok(existsSync(join(execDir, 'runs', 'M1', 'T01-01.json')))
    assert.ok(existsSync(join(execDir, 'replays', 'M1', 'T01-01-R1.json')))
    assert.equal(JSON.parse(readFileSync(join(execDir, 'replays', 'M1', 'T01-01-R1.json'), 'utf8')).runId, 'T01-01')
    assert.equal(JSON.parse(readFileSync(sub, 'utf8')).linkedRunId, 'T01-01')
    const man = JSON.parse(readFileSync(join(understanding, 'manifest.json'), 'utf8'))
    assert.deepEqual(man.questions.C01.models.unknown.runIds, ['C01-01'])
    assert.match(man.questions.C01.models.unknown.statusEvidence.pass, /C01-01\.json$/)

    // 幂等：二次 no-op，文件不变
    const before = readFileSync(join(understanding, 'runs', 'unknown', 'C01-01.json'), 'utf8')
    const out = migrateRunIds('demo', { root, yes: true })
    assert.equal(out.noop, true)
    assert.equal(readFileSync(join(understanding, 'runs', 'unknown', 'C01-01.json'), 'utf8'), before)

    // 冲突：两个文件共用同一 legacy runId → exit 2 且零改名
    put(join(understanding, 'runs', 'unknown', 'C01-20261121-01.json'), { runId: 'C01-20261121-01', questionId: 'C01', attemptNo: 2, specVersion: 'v14' })
    put(join(understanding, 'runs', 'unknown2', 'C01-20261121-01.json'), { runId: 'C01-20261121-01', questionId: 'C01', attemptNo: 3, specVersion: 'v14' })
    assert.throws(() => migrateRunIds('demo', { root, yes: true }), (e) => e.exitCode === 2)
    assert.ok(existsSync(join(understanding, 'runs', 'unknown', 'C01-20261121-01.json')), '冲突时零改名')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-run-ids：同一 id 跨日旧序号会撞 → 按全局序重排（FR-01）', () => {
  const { root, understanding } = tempUnderstanding()
  const dir = join(understanding, 'runs', 'M1')
  const put = (name, obj) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name), JSON.stringify(obj))
  }
  put('C01-20261124-04.json', { runId: 'C01-20261124-04', questionId: 'C01', attemptNo: 1, specVersion: 'v2' })
  put('C01-20261125-04.json', { runId: 'C01-20261125-04', questionId: 'C01', attemptNo: 2, specVersion: 'v2' })
  try {
    migrateRunIds('demo', { root, yes: true })
    assert.ok(existsSync(join(dir, 'C01-01.json')))
    assert.ok(existsSync(join(dir, 'C01-02.json')))
    assert.equal(JSON.parse(readFileSync(join(dir, 'C01-02.json'), 'utf8')).runId, 'C01-02')
    assert.equal(existsSync(join(dir, 'C01-20261124-04.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：3 份一致写 pass 与 manifest（byModel 结构）；2 份拒绝', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    assert.throws(() => judgeQuestion('demo', 'C01', { understanding }), (e) => e.exitCode === 1)
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['E', 'C'], attemptKind: 'normal', contextId: ctx, sessionId: `S${i + 1}` }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.status, 'pass')
    const manifest = JSON.parse(readFileSync(join(understanding, 'manifest.json'), 'utf8'))
    assert.equal(manifest.overall, 'pass')
    assert.equal(manifest.questions.C01.models.unknown.status, 'pass')
    assert.equal(manifest.questions.C01.models.unknown.attempts, 3)
    assert.deepEqual(manifest.nodes, {}, '题无 dependsOn 时 nodes 为空')
    const report = statusReport('demo', { understanding })
    assert.equal(report.rows.length, 1)
    assert.equal(report.rows[0].modelId, 'unknown')
    assert.equal(report.manifest.overall, 'pass')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：gate 未过时拒写 pass，manifest 落 blocked-gate', () => {
  const { root, understanding } = tempUnderstanding([{ ...QUESTION, gate: { status: 'blocked-gate' } }])
  try {
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx, sessionId: `S${i + 1}` }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.status, 'blocked-gate')
    assert.equal(out.manifest.overall, 'fail')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('P0-29：nodes → questions 双向一致；重复域去重；旧名在 judge/status 均断链', () => {
  const question = { ...QUESTION, dependsOn: ['D-锚内容', 'D-锚内容'] }
  const { root, understanding } = tempUnderstanding([question])
  try {
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx, sessionId: `S${i + 1}` }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.deepEqual(out.manifest.nodes, { 'D-锚内容': ['C01'] }, '同题同域只列一次')
    for (const [domain, ids] of Object.entries(out.manifest.nodes)) {
      for (const id of ids) assert.ok(question.dependsOn.includes(domain) && id === question.id, '题目侧可回到节点')
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }

  const legacy = tempUnderstanding([{ ...QUESTION, dependsOn: ['D-锚支撑'] }])
  try {
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx, sessionId: `S${i + 1}` }, { understanding: legacy.understanding })
    assert.throws(() => judgeQuestion('demo', 'C01', { understanding: legacy.understanding }), /不在 PRD §5 现值域：D-锚支撑/)
    writeFileSync(join(legacy.understanding, 'manifest.json'), JSON.stringify({ questions: {} }))
    assert.throws(() => statusReport('demo', { understanding: legacy.understanding }), /不在 PRD §5 现值域：D-锚支撑/)
  } finally {
    rmSync(legacy.root, { recursive: true, force: true })
  }
})

test('CLI --file：批量 record 与批量 judge（defaults 复用，单条失败不断批）', () => {
  const cases = [
    { id: 'C01', answer: ['C'], covers: ['L-A'], gate: { status: 'pass' } },
    { id: 'C02', answer: ['E'], covers: ['L-B'], gate: { status: 'pass' } },
  ]
  const { root, understanding } = tempUnderstanding(cases)
  try {
    writeFileSync(join(understanding, 'leaves.json'), JSON.stringify({ rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] }))
    const batchFile = join(root, 'batch-record.json')
    writeFileSync(
      batchFile,
      JSON.stringify({
        defaults: { model: 'm', prompt: 'p1', attemptKind: 'normal', sessionId: 'S1' },
        runs: [
          ...['a', 'b', 'c'].map((context) => ({ question: 'C01', answer: ['C'], context })),
          ...['a', 'b', 'c'].map((context) => ({ question: 'C02', answer: ['E'], context })),
        ],
      }),
    )
    const rec = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--root', root, '--file', batchFile], { encoding: 'utf8' })
    assert.equal(rec.status, 0, rec.stderr)
    assert.match(rec.stdout, /batch record ok：6 项/)

    const judgeFile = join(root, 'batch-judge.json')
    writeFileSync(judgeFile, JSON.stringify({ questions: ['C01', 'C02'] }))
    const judged = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--root', root, '--file', judgeFile], { encoding: 'utf8' })
    assert.equal(judged.status, 0, judged.stderr)
    assert.match(judged.stdout, /batch judge ok：2 题/)
    const manifest = JSON.parse(readFileSync(join(understanding, 'manifest.json'), 'utf8'))
    assert.equal(manifest.questions.C01.models.m.status, 'pass')
    assert.equal(manifest.questions.C02.models.m.status, 'pass')
    assert.equal(manifest.models.m.understandingScore.rate, 1)

    // 单条失败不断批：未知题号只影响自己
    writeFileSync(judgeFile, JSON.stringify(['NOPE', 'C01']))
    const bad = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--root', root, '--file', judgeFile], { encoding: 'utf8' })
    assert.equal(bad.status, 1)
    assert.match(bad.stdout, /batch judge 失败：1\/2 题/)
    assert.match(bad.stderr, /第 1 项（NOPE）/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI --file：question 也可由 defaults 提供（校验与调用同口径）', () => {
  const cases = [{ id: 'C01', answer: ['C'], covers: ['L-A'], gate: { status: 'pass' } }]
  const { root } = tempUnderstanding(cases)
  try {
    const batchFile = join(root, 'batch-defaults.json')
    writeFileSync(
      batchFile,
      JSON.stringify({
        defaults: { question: 'C01', model: 'm', prompt: 'p1', attemptKind: 'normal', sessionId: 'S1' },
        runs: ['a', 'b', 'c'].map((context) => ({ answer: ['C'], context })),
      }),
    )
    const rec = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--root', root, '--file', batchFile], { encoding: 'utf8' })
    assert.equal(rec.status, 0, rec.stderr)
    assert.match(rec.stdout, /batch record ok：3 项/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI record：缺批次打点 → exit 2 不写 run；打点后 duration_ms 为正（TC-QU-03/04）', () => {
  const { root, understanding } = tempUnderstanding([QUESTION])
  try {
    const args = ['--question', 'C01', '--answer', '["C"]', '--model', 'm', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal', '--session-id', 'S1']
    const record = () => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--root', root, ...args], { encoding: 'utf8' })
    const no = record()
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr + no.stdout, /slot-acquire --kind understanding/)
    assert.equal(existsSync(join(understanding, 'runs')), false)
    const dev = JSON.parse(readFileSync(join(understanding, 'deviations.json'), 'utf8'))
    assert.equal(dev.items.at(-1).kind, 'missing-start')
    assert.ok(dev.items.at(-1).next)

    mkdirSync(join(understanding, 'timing'), { recursive: true })
    writeFileSync(join(understanding, 'timing', 'batch-1.json'), JSON.stringify({ key: 'batch-1', startedAt: new Date().toISOString(), meta: { kind: 'understanding' } }))
    const ok = record()
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const modelDir = join(understanding, 'runs', 'm')
    const [file] = readdirSync(modelDir)
    const saved = JSON.parse(readFileSync(join(modelDir, file), 'utf8'))
    assert.ok(saved.duration_ms > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI record：显式 --duration-ms 优先于批次打点', () => {
  const { root, understanding } = tempUnderstanding([QUESTION])
  try {
    mkdirSync(join(understanding, 'timing'), { recursive: true })
    writeFileSync(join(understanding, 'timing', 'batch-1.json'), JSON.stringify({ key: 'batch-1', startedAt: new Date(Date.now() - 60000).toISOString(), meta: {} }))
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--root', root, '--question', 'C01', '--answer', '["C"]', '--model', 'm', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal', '--session-id', 'S1', '--duration-ms', '1234'], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const modelDir = join(understanding, 'runs', 'm')
    const [file] = readdirSync(modelDir)
    assert.equal(JSON.parse(readFileSync(join(modelDir, file), 'utf8')).duration_ms, 1234)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('status：无 manifest 时 exit 2；未知子命令 exit 2', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    assert.throws(() => statusReport('demo', { understanding }), (e) => e.exitCode === 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  const unknown = spawnSync(process.execPath, [CLI, 'explode'], { encoding: 'utf8' })
  assert.equal(unknown.status, 2)
  const missing = spawnSync(process.execPath, [CLI, 'record', '--rule', 'evidence-before-conclusion'], { encoding: 'utf8' })
  assert.equal(missing.status, 2)
})

// ── 多模型支持（spec 多模型 §4.1 / §5 F1/F2/F7 / §6 AC3/AC4）──

/** 两模型理解度夹具：ModelA 3 份正确答案，ModelB nWrong 份错误答案（默认 3） */
function tempTwoModels({ wrongRuns = 3 } = {}) {
  const { root, understanding } = tempUnderstanding()
  for (const ctx of ['a1', 'a2', 'a3']) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: `A-${ctx}`, modelId: 'ModelA', sessionId: `A-${ctx}` }, { understanding })
  for (let i = 1; i <= wrongRuns; i += 1) {
    recordRun('demo', 'C01', { answer: ['X'], attemptKind: 'normal', contextId: `B-${i}`, modelId: 'ModelB', sessionId: `B-${i}` }, { understanding })
  }
  return { root, understanding }
}

test('多模型并存：两模型各 3 份互不挤占预算，judge --model 各自出键（AC3）', () => {
  const { root, understanding } = tempTwoModels()
  try {
    assert.equal(countAttempts(listRunJson(understanding), { specVersion: 'v2', modelId: 'ModelA' }), 3)
    assert.equal(countAttempts(listRunJson(understanding), { specVersion: 'v2', modelId: 'ModelB' }), 3)
    const a = judgeQuestion('demo', 'C01', { understanding, modelId: 'ModelA' })
    assert.equal(a.status, 'pass')
    const b = judgeQuestion('demo', 'C01', { understanding, modelId: 'ModelB' })
    assert.equal(b.status, 'failed')
    assert.equal(b.manifest.questions.C01.models.ModelA.status, 'pass')
    assert.equal(b.manifest.questions.C01.models.ModelB.status, 'failed')
    assert.equal(Object.keys(b.manifest.questions.C01.models).length, 2, '两键并存互不覆盖')
    assert.equal(b.manifest.overall, 'fail', '任一模型 fail → overall fail')
    assert.deepEqual(b.manifest.models.ModelA.statusCounts, { pass: 1 })
    assert.deepEqual(b.manifest.models.ModelB.statusCounts, { failed: 1 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/** 递归读 understanding/runs/ 下全部 run JSON（模型单层布局通用） */
function listRunJson(understanding) {
  const out = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.json')) out.push(JSON.parse(readFileSync(p, 'utf8')))
    }
  }
  walk(join(understanding, 'runs'))
  return out
}

test('同模型第 4 份 → 该模型该题 failed；另一模型不受影响（F1/AC4）', () => {
  const { root, understanding } = tempTwoModels()
  try {
    recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: 'A-4', modelId: 'ModelA', sessionId: 'A-4' }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding, modelId: 'ModelA' })
    assert.equal(out.status, 'failed')
    assert.match(out.reasons.join(';'), /attempts 超 3/)
    assert.equal(out.manifest.questions.C01.models.ModelA.status, 'failed')
    // ModelB 仍可独立判定为 failed（答案偏离键），不受 ModelA 超 3 影响
    const b = judgeQuestion('demo', 'C01', { understanding, modelId: 'ModelB' })
    assert.equal(b.status, 'failed')
    assert.deepEqual(b.manifest.questions.C01.models.ModelB.reasons, ['答案偏离键'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge 不带 --model：循环判定两模型，各自独立出状态（F2）', () => {
  const { root, understanding } = tempTwoModels()
  try {
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.results.length, 2)
    assert.equal(out.failures.length, 0)
    assert.deepEqual(out.results.map((r) => [r.modelId, r.status]).sort(), [['ModelA', 'pass'], ['ModelB', 'failed']])
    assert.equal(out.manifest.questions.C01.models.ModelA.status, 'pass')
    assert.equal(out.manifest.questions.C01.models.ModelB.status, 'failed')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('循环判定中单模型 run 不足不中断其他模型（§4.2-8 失败处置）', () => {
  const { root, understanding } = tempTwoModels({ wrongRuns: 2 })
  try {
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.results.length, 1, 'ModelA 正常判定')
    assert.equal(out.results[0].status, 'pass')
    assert.equal(out.failures.length, 1, 'ModelB run 不足记失败')
    assert.match(out.failures[0].reasons.join(';'), /不足 3 份/)
    assert.equal(out.manifest.questions.C01.models.ModelA.status, 'pass')
    assert.equal(out.manifest.questions.C01.models.ModelB, undefined, '失败模型不落键')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --model 指定无 run 的模型：单目标失败抛 exit 1（TC-RUN-08）', () => {
  const { root, understanding } = tempTwoModels()
  try {
    assert.throws(() => judgeQuestion('demo', 'C01', { understanding, modelId: 'ModelC' }), (e) => e.exitCode === 1 && /不足 3 份/.test(e.message))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('attemptNo 按 (questionId, specVersion, modelId) 递增；runId 序号仍全量防撞（TC-RUN-04）', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const a1 = recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'normal', contextId: 'x1', modelId: 'ModelA', sessionId: 'S1' }, { understanding })
    const a2 = recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'normal', contextId: 'x2', modelId: 'ModelA', sessionId: 'S2' }, { understanding })
    const b1 = recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'normal', contextId: 'x3', modelId: 'ModelB', sessionId: 'S3' }, { understanding })
    assert.equal(a2.run.attemptNo, 2)
    assert.equal(b1.run.attemptNo, 1, 'ModelB 从 1 计，不继承 ModelA 的序')
    assert.notEqual(a1.run.runId, b1.run.runId, 'runId 当日序号全量计数，两模型不撞')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('兼容读取：旧单值 manifest 在新代码下 judge 原地升级（F7）', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx, modelId: 'LegacyM', sessionId: `S${i + 1}` }, { understanding })
    // 旧单值 manifest：status 直接在题键下、无 models
    writeFileSync(join(understanding, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v2', overall: 'fail', skipped: [], statusCounts: {}, questions: {}, stale: [], nodes: {} }))
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.questions.C01.models.LegacyM.status, 'pass')
    assert.equal(out.manifest.questions.C01.status, undefined, '单值键已升级为 models.<modelId>')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('statusReport：按模型分行输出，两模型两行（TC-RUN-07）', () => {
  const { root, understanding } = tempTwoModels()
  try {
    judgeQuestion('demo', 'C01', { understanding })
    const report = statusReport('demo', { understanding })
    assert.equal(report.rows.length, 2)
    const byModel = Object.fromEntries(report.rows.map((r) => [r.modelId, r.status]))
    assert.deepEqual(byModel, { ModelA: 'pass', ModelB: 'failed' })
    assert.ok(report.rows.every((r) => r.runIds.length === 3), 'runs 证据列保留')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('overall：questions.<qid> = null 视为未判定，不参与 fail 判定（§3）', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    for (const [i, ctx] of ['ctx-1', 'ctx-2', 'ctx-3'].entries()) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx, sessionId: `S${i + 1}` }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding })
    out.manifest.questions.C02 = null
    delete out.manifest.models.unknown.understandingScore
    // 直接复用 refreshManifest 语义：经 statusReport 重算 overall
    writeFileSync(join(understanding, 'manifest.json'), JSON.stringify(out.manifest))
    const report = statusReport('demo', { understanding })
    assert.equal(report.manifest.overall, 'pass', 'null 题不参与 fail 判定')
    assert.equal(report.rows.find((r) => r.id === 'C02').status, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：落盘为 runs/<模型>/<runId>.json，不建日期目录', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const { run: r, file } = recordRun('demo', 'C01', run({ modelId: 'DeepSeek-V4.1-Flash' }), { understanding })
    const rel = file.replace(/\\/g, '/')
    assert.match(rel, /\/understanding\/runs\/DeepSeek-V4\.1-Flash\/C01-\d{2,}\.json$/)
    assert.equal(/\/runs\/\d{8}/.test(rel), false, '不得出现日期目录')
    assert.equal(r.modelId, 'DeepSeek-V4.1-Flash')
    assert.deepEqual(readdirSync(join(understanding, 'runs')), ['DeepSeek-V4.1-Flash'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/** 迁移夹具：理解度 + 执行度均为轮次层，含 statusEvidence、两份 manifest、round.json、superseded */
function tempMigrate() {
  const root = mkdtempSync(join(tmpdir(), 'rule-migrate-'))
  const base = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const u = join(base, 'understanding')
  const e = join(base, 'execution')
  const put = (p, obj) => {
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  put(join(u, 'runs', '20261121-v2', 'M1', 'C01-20261121-01.json'), { runId: 'C01-20261121-01', questionId: 'C01', modelId: 'M1', specVersion: 'v2' })
  put(join(u, 'runs', '20261121-v2', 'round.json'), { note: 'legacy' })
  put(join(u, 'runs', 'contexts.json'), { runId: 'C01-20261120-01', contextId: 'ctx' })
  put(join(u, 'questions.json'), { rule: 'demo', cases: [{ id: 'C01' }] })
  put(join(u, 'leaves.json'), { rule: 'demo', leaves: [{ leafId: 'L1', domain: 'D-锚' }] })
  put(join(u, 'manifest.json'), {
    rule: 'demo', version: 'v2', overall: 'pass', skipped: [],
    questions: { C01: { models: { M1: { status: 'pass', runIds: ['C01-20261121-01'], statusEvidence: { pass: 'runs/20261121-v2/M1/C01-20261121-01.json' }, attempts: 1, reasons: [] } } } },
  })
  put(join(e, 'runs', '20261121', 'M1', 'T01-20261121-01.json'), { runId: 'T01-20261121-01', taskId: 'T01', modelId: 'M1', specVersion: 'v9' })
  put(join(e, 'submissions', '20261121-v9', 'M1', 'T01-E1-01.json'), { submissionId: 'T01-E1-01', taskId: 'T01', executorId: 'E1', attempt: 1, modelId: 'M1', specVersion: 'v9', outcome: 'accepted', reasons: [], linkedRunId: 'T01-20261121-01' })
  put(join(e, 'submissions', '20261121-v10', 'M1', 'T01-E1-01.json'), { submissionId: 'T01-E1-01', taskId: 'T01', executorId: 'E1', attempt: 1, modelId: 'M1', specVersion: 'v10', outcome: 'accepted', reasons: [], linkedRunId: 'T01-20261121-01' })
  put(join(e, 'replays', '20261121-v9', 'M1', 'T01-20261121-01-R1.json'), { runId: 'T01-20261121-01', taskId: 'T01', replayerId: 'R1', items: {} })
  put(join(e, 'replays', 'superseded', 'old.json'), { runId: 'T01-20261120-00', replayerId: 'R0', items: {} })
  put(join(e, 'tasks.json'), { rule: 'demo', version: 'v9', tasks: [{ id: 'T01' }] })
  put(join(e, 'manifest.json'), {
    rule: 'demo', version: 'v9', overall: 'pass', skipped: [],
    tasks: { T01: { models: { M1: { status: 'pass', runIds: ['T01-20261121-01'], runs: [], firstPass: true, submissionCount: 2, reasons: [] } } } },
  })
  return { root, base, u, e }
}

test('migrate：轮次层下沉为模型单层，statusEvidence 去轮次段，复跑 no-op', () => {
  const { root, u, e } = tempMigrate()
  try {
    assert.equal(migrateRule('demo', { root, yes: false }).changed, false)
    assert.equal(migrateRule('demo', { root, yes: true }).changed, true)
    assert.equal(existsSync(join(u, 'runs', 'M1', 'C01-20261121-01.json')), true)
    assert.equal(existsSync(join(u, 'runs', '20261121-v2')), false)
    assert.equal(existsSync(join(u, 'runs', 'contexts.json')), true)
    assert.equal(existsSync(join(e, 'runs', 'M1', 'T01-20261121-01.json')), true)
    assert.equal(existsSync(join(e, 'submissions', 'M1', 'v9--T01-E1-01.json')), true)
    assert.equal(existsSync(join(e, 'submissions', 'M1', 'v10--T01-E1-01.json')), true)
    assert.equal(existsSync(join(e, 'replays', 'M1', 'T01-20261121-01-R1.json')), true)
    assert.equal(existsSync(join(e, 'replays', 'superseded', 'old.json')), true)
    const m = JSON.parse(readFileSync(join(u, 'manifest.json'), 'utf8'))
    assert.equal(m.questions.C01.models.M1.statusEvidence.pass, 'runs/M1/C01-20261121-01.json')
    assert.equal(migrateRule('demo', { root, yes: true }).changed, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate：同名目标内容不同 → exit 2，源不动', () => {
  const { root, e } = tempMigrate()
  try {
    const target = join(e, 'submissions', 'M1', 'v9--T01-E1-01.json')
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify({ submissionId: 'T01-E1-01', specVersion: 'v9', note: 'different' }))
    assert.throws(() => migrateRule('demo', { root, yes: true }), (err) => err.exitCode === 2)
    assert.equal(existsSync(join(e, 'submissions', '20261121-v9', 'M1', 'T01-E1-01.json')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate：round.json-only 目录与空日期壳删除；未知根层 JSON exit 2', () => {
  const { root, base, u, e } = tempMigrate()
  try {
    mkdirSync(join(u, 'runs', '20260101-v1'), { recursive: true })
    assert.equal(migrateRule('demo', { root, yes: true }).changed, true)
    assert.equal(existsSync(join(u, 'runs', '20260101-v1')), false)
    assert.equal(existsSync(join(u, 'runs', '20261121-v2')), false)

    const p = join(e, 'runs', 'unknown.json')
    writeFileSync(p, JSON.stringify({ note: 'no modelId' }))
    assert.throws(() => migrateRule('demo', { root, yes: true }), (err) => err.exitCode === 2)
    assert.equal(existsSync(p), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate：根层平铺 run 迁入模型目录后 statusEvidence 同步改写（AC10）', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-migrate-flat-'))
  const base = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const u = join(base, 'understanding')
  const put = (p, obj) => {
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  try {
    put(join(u, 'runs', 'C01-20261121-01.json'), { runId: 'C01-20261121-01', questionId: 'C01', modelId: 'M1', specVersion: 'v2' })
    put(join(u, 'questions.json'), { rule: 'demo', cases: [{ id: 'C01' }] })
    put(join(u, 'leaves.json'), { rule: 'demo', leaves: [{ leafId: 'L1', domain: 'D-锚' }] })
    put(join(u, 'manifest.json'), {
      rule: 'demo', version: 'v2', overall: 'pass', skipped: [],
      questions: { C01: { models: { M1: { status: 'pass', runIds: ['C01-20261121-01'], statusEvidence: { pass: 'runs/C01-20261121-01.json' }, attempts: 1, reasons: [] } } } },
    })
    assert.equal(migrateRule('demo', { root, yes: true }).changed, true)
    const ev = JSON.parse(readFileSync(join(u, 'manifest.json'), 'utf8')).questions.C01.models.M1.statusEvidence.pass
    assert.equal(ev, 'runs/M1/C01-20261121-01.json')
    assert.equal(existsSync(join(u, ev)), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate：轮次目录内散落文件 → exit 2，文件与源均不动', () => {
  const { root, u } = tempMigrate()
  try {
    const stray = join(u, 'runs', '20261121-v2', 'notes.md')
    writeFileSync(stray, 'hand-written evidence')
    assert.throws(() => migrateRule('demo', { root, yes: true }), (err) => err.exitCode === 2)
    assert.equal(existsSync(stray), true)
    assert.equal(existsSync(join(u, 'runs', '20261121-v2', 'M1', 'C01-20261121-01.json')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Task 3：sessionId 贯穿理解度落盘链路 ──
const countJson = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0)

test('理解度 record 缺 sessionId → exit 2 且零新增', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const before = countJson(join(understanding, 'runs'))
    // --duration-ms 绕开批次打点，确保失败只因缺 sessionId（否则会先报「缺批次开始时间」）
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--question', 'C01', '--answer', '["C","E"]',
      '--model', 'm1', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal',
      '--duration-ms', '100', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stderr, /session-id/)
    assert.equal(countJson(join(understanding, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('理解度 --file 任一条缺 sessionId → 整批 exit 2 且零新增', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const batch = join(root, 'under-batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { model: 'm1', prompt: 'p1', context: 'ctx1', attemptKind: 'normal' }, runs: [
      { question: 'C01', answer: ['C', 'E'], sessionId: 'S1' },
      { question: 'C01', answer: ['C', 'E'] },
    ] }))
    const before = countJson(join(understanding, 'runs'))
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', batch, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.equal(countJson(join(understanding, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('严格轮禁止回退旧批次打点：只有 batch-1 时 record exit 2', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const round = '20260101000000-demo-four-dim'
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', round)
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'run.json'), JSON.stringify({ rule: 'demo', strictIndependence: true }))
    const execution = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(execution, { recursive: true })
    writeFileSync(join(execution, 'eval-run.json'), JSON.stringify({ reportDir: `docs/reports/evaluation/rule/${round}`, startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
    mkdirSync(join(understanding, 'timing'), { recursive: true })
    writeFileSync(join(understanding, 'timing', 'batch-1.json'), JSON.stringify({ key: 'batch-1', startedAt: new Date(Date.now() - 60000).toISOString(), meta: { kind: 'understanding' } }))
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--question', 'C01', '--answer', '["C","E"]',
      '--model', 'm1', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal', '--session-id', 'S1', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /严格轮不回退旧打点|缺开始时间/)
    assert.equal(existsSync(join(understanding, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('ENTRY-B1 / ENTRY-N6：sessionId 64 合法、65 与非法字符 exit 2，仅合法那条落盘', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const args = ['record', '--rule', 'demo', '--question', 'C01', '--answer', '["C","E"]', '--model', 'm1',
      '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal', '--duration-ms', '100', '--root', root]
    const before = countJson(join(understanding, 'runs'))
    const ok = spawnSync(process.execPath, [CLI, ...args, '--session-id', 'a'.repeat(64)], { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(countJson(join(understanding, 'runs')), before + 1)
    const [runFile] = readdirSync(join(understanding, 'runs', 'm1'))
    assert.equal(JSON.parse(readFileSync(join(understanding, 'runs', 'm1', runFile), 'utf8')).sessionId, 'a'.repeat(64))
    const tooLong = spawnSync(process.execPath, [CLI, ...args, '--session-id', 'a'.repeat(65)], { encoding: 'utf8' })
    assert.equal(tooLong.status, 2)
    assert.match(tooLong.stderr, /sessionId 非法/)
    const badChar = spawnSync(process.execPath, [CLI, ...args, '--session-id', 'S 1'], { encoding: 'utf8' })
    assert.equal(badChar.status, 2)
    assert.match(badChar.stderr, /sessionId 非法/)
    assert.equal(countJson(join(understanding, 'runs')), before + 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot-acquire --kind understanding 后 record 从区间取 duration（TC-TIME-understanding）', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const execution = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(execution, { recursive: true })
    writeFileSync(
      join(execution, 'eval-run.json'),
      JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20260101000000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }),
    )
    const slot = spawnSync(process.execPath, [EXEC_CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'understanding', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const rec = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--question', 'C01', '--answer', '["C","E"]', '--model', 'm1', '--prompt', 'p1', '--context', 'ctx1', '--attempt-kind', 'normal', '--session-id', 'S1', '--root', root], { encoding: 'utf8' })
    assert.equal(rec.status, 0, `${rec.stdout}${rec.stderr}`)
    const [file] = readdirSync(join(understanding, 'runs', 'm1'))
    assert.ok(JSON.parse(readFileSync(join(understanding, 'runs', 'm1', file), 'utf8')).duration_ms > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 交接件：理解度任务书（spec 2026-11-25-rule-eval-handoff-contract FR-01）──

const Q_CLI = join(HERE, 'rule-questions.mjs')

test('TC-HAND-04/10：prompt --handoff 产出三件且同目录；缺 questions.json exit 2', () => {
  const { root, understanding } = tempUnderstanding()
  const ruleDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  try {
    mkdirSync(join(ruleDir, 'execution'), { recursive: true })
    writeFileSync(join(ruleDir, 'execution', 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), finishedAt: null, abandoned: false }))
    mkdirSync(join(root, 'output', 'rules'), { recursive: true })
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\n')

    const h = join(root, 'handoff')
    const r = spawnSync(process.execPath, [Q_CLI, 'prompt', '--rule', 'demo', '--handoff', h, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readdirSync(h).sort(), ['answers.json', 'question.md', 'task.md'])
    const head = readFileSync(join(h, 'task.md'), 'utf8').split(/\r?\n/).slice(0, 5).join('\n')
    assert.ok(head.includes('回答 1 道理解题'))
    assert.deepEqual(JSON.parse(readFileSync(join(h, 'answers.json'), 'utf8')).runs, [{ question: 'C01', answer: [] }])

    rmSync(join(understanding, 'questions.json'))
    const bad = spawnSync(process.execPath, [Q_CLI, 'prompt', '--rule', 'demo', '--handoff', join(root, 'h2'), '--root', root], { encoding: 'utf8' })
    assert.equal(bad.status, 2)
    assert.equal(existsSync(join(root, 'h2', 'answers.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-11：--handoff 落点被目录占位 → exit 2 且不写 task.md', () => {
  const { root } = tempUnderstanding()
  const ruleDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  try {
    mkdirSync(join(ruleDir, 'execution'), { recursive: true })
    writeFileSync(join(ruleDir, 'execution', 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), finishedAt: null, abandoned: false }))
    mkdirSync(join(root, 'output', 'rules'), { recursive: true })
    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\n')

    const h = join(root, 'handoff-blocked')
    mkdirSync(join(h, 'answers.json'), { recursive: true })
    const r = spawnSync(process.execPath, [Q_CLI, 'prompt', '--rule', 'demo', '--handoff', h, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, r.stderr)
    assert.match(r.stderr, /交接件落点不是文件/)
    assert.equal(existsSync(join(h, 'task.md')), false)
    assert.equal(statSync(join(h, 'answers.json')).isDirectory(), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 理解度 answers.json 预检 --check（spec FR-02）────────────────────────────

test('TC-CHK-11/12/15：answers.json 预检合规、空答案拒收、与 --question 互斥', () => {
  const { root } = tempUnderstanding()
  try {
    const file = join(root, 'answers.json')
    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: ['C', 'E'] }] }))
    const ok = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', file, '--check', '--root', root], { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /^check ok：/)
    assert.equal(existsSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'runs')), false)

    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: [] }] }))
    const empty = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', file, '--check', '--root', root], { encoding: 'utf8' })
    assert.equal(empty.status, 2)
    assert.match(empty.stderr, /非空字符串数组/)

    const both = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', file, '--question', 'C01', '--check', '--root', root], { encoding: 'utf8' })
    assert.equal(both.status, 2)
    assert.match(both.stderr, /互斥/)

    writeFileSync(file, '{}')
    assert.equal(spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', file, '--check', '--root', root], { encoding: 'utf8' }).status, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 理解度 answers.json 直连批量 record（spec FR-03）─────────────────────────

const batchCli = (root, file, ...extra) => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--file', file, ...extra, '--root', root], { encoding: 'utf8' })

test('TC-ANS-01/02/03/09/11：仅 runs + CLI 补齐能落账；优先级 item > 文件 > CLI', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const file = join(root, 'answers.json')
    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: ['C', 'E'] }] }))
    const r = batchCli(root, file, '--model', 'm', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(r.status, 0, r.stderr)
    const runsDir = join(understanding, 'runs', 'm')
    const files = readdirSync(runsDir).filter((f) => f.endsWith('.json'))
    assert.equal(files.length, 1)
    const recorded = JSON.parse(readFileSync(join(runsDir, files[0]), 'utf8'))
    assert.equal(recorded.questionId, 'C01')
    assert.equal(recorded.promptVersion, 'p1')
    assert.equal(recorded.contextId, 'c1')

    writeFileSync(join(root, 'nested.json'), JSON.stringify({ defaults: { model: 'file-m', prompt: 'p2', context: 'c2', attemptKind: 'normal', sessionId: 'S9' }, runs: [{ question: 'C01', answer: ['C'] }, { question: 'C01', answer: ['E'], prompt: 'p3' }] }))
    const r2 = batchCli(root, join(root, 'nested.json'), '--model', 'cli-m', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(r2.status, 0, r2.stderr)
    const all = readdirSync(join(understanding, 'runs')).flatMap((d) => readdirSync(join(understanding, 'runs', d)).map((f) => JSON.parse(readFileSync(join(understanding, 'runs', d, f), 'utf8'))))
    assert.ok(all.some((x) => x.modelId === 'file-m' && x.promptVersion === 'p2'))
    assert.ok(all.some((x) => x.modelId === 'file-m' && x.promptVersion === 'p3'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ANS-04/05/06/07/10：缺字段 fixed 串与结构坏 exit 2', () => {
  const { root } = tempUnderstanding()
  try {
    const file = join(root, 'answers.json')
    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: ['C'] }] }))
    const missModel = batchCli(root, file, '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(missModel.status, 2)
    assert.match(missModel.stderr, /缺 model（可在 defaults 或命令行旗标提供）/)

    const missPrompt = batchCli(root, file, '--model', 'm', '--session-id', 'S1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(missPrompt.status, 2)
    assert.match(missPrompt.stderr, /缺 prompt（可在 defaults 或命令行旗标提供）/)

    const missKind = batchCli(root, file, '--model', 'm', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1')
    assert.equal(missKind.status, 2)
    assert.match(missKind.stderr, /缺 attemptKind（可在 defaults 或命令行旗标提供）/)

    const missSession = batchCli(root, file, '--model', 'm', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(missSession.status, 2)
    assert.match(missSession.stderr, /sessionId/)

    writeFileSync(file, '{}')
    assert.equal(batchCli(root, file, '--model', 'm', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal').status, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ANS-08：一条坏一条好 → 好的落账、整体 exit 1', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const file = join(root, 'answers.json')
    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: 'bad' }, { question: 'C01', answer: ['C'] }] }))
    const r = batchCli(root, file, '--model', 'm', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal')
    assert.equal(r.status, 1)
    assert.match(r.stdout, /失败：1\/2/)
    assert.equal(readdirSync(join(understanding, 'runs', 'm')).filter((f) => f.endsWith('.json')).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
