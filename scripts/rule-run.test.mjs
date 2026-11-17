// 运行/判定/状态机测试（spec §3.3 / §3.4 / §4.4–§4.6）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { countAttempts, computeStatus, judgeQuestion, normalizeAnswer, parseBool, recordRun, statusReport } from './rule-run.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-run.mjs')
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
  ...over,
})
const statusOf = (runs, over = {}, opts = {}) => computeStatus(runs, { ...QUESTION, ...over }, opts)

/** 造一个临时 understanding 目录，供 record / judge / status 落盘测试 */
function tempUnderstanding(cases = [QUESTION]) {
  const dir = mkdtempSync(join(tmpdir(), 'rule-run-'))
  const understanding = join(dir, 'understanding')
  mkdirSync(understanding, { recursive: true })
  writeFileSync(join(understanding, 'questions.json'), JSON.stringify({ rule: 'demo', cases }, null, 2))
  return { root: dir, understanding }
}

test('token 折算：promptChars 只计题面可见字段，不含答案键；tokenEstimate 自洽', () => {
  const q = { ...QUESTION, question: '题面正文', options: ['A', 'B'], rationale: '不公开理由', grounding: ['rules/demo.md:1'], wrong_marks: { A: '错' } }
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

test('normalizeAnswer：多选排序去重后比较', () => {
  assert.equal(normalizeAnswer(['E', 'C', 'C']), normalizeAnswer(['C', 'E']))
  assert.notEqual(normalizeAnswer(['C']), normalizeAnswer(['C', 'E']))
})

test('pass：3/3 一致且等于键、全确定、无人改判', () => {
  assert.equal(statusOf([run(), run({ answer: ['E', 'C'] }), run()]).status, 'pass')
})

test('run 不足 3 份不判 pass', () => {
  const result = statusOf([run(), run()])
  assert.equal(result.status, null)
  assert.match(result.reasons[0], /不足 3 份/)
})

test('3/3 不一致 / 偏离键 / 犹豫 / 改判均不判 pass', () => {
  assert.equal(statusOf([run(), run(), run({ answer: ['C'] })]).status, 'failed')
  assert.equal(statusOf([run({ answer: ['C'] }), run({ answer: ['C'] }), run({ answer: ['C'] })]).status, 'failed')
  assert.equal(statusOf([run(), run({ confidence: '犹豫' }), run()]).status, 'failed')
  assert.equal(statusOf([run(), run({ changed: true }), run()]).status, 'failed')
})

test('key-disputed：3 份同句同读法且与键冲突；无同句证据则不算', () => {
  const disputed = () => run({ answer: ['C'], grounding: ['rules/x.md:7'] })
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
    const r1 = recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: 'ctx-1' }, { understanding })
    const r2 = recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: 'ctx-2' }, { understanding })
    assert.notEqual(r1.run.runId, r2.run.runId)
    assert.equal(r2.run.attemptNo, 2)
    assert.equal(JSON.parse(readFileSync(r1.file, 'utf8')).contextId, 'ctx-1')
    assert.throws(() => recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'normal', confidence: '犹豫' }, { understanding }), /三件套|originalSentence/)
    assert.throws(() => recordRun('demo', 'C01', { answer: ['C'], attemptKind: 'unknown' }, { understanding }), /attempt-kind/)
    assert.throws(() => recordRun('demo', 'C99', { answer: ['C'], attemptKind: 'normal' }, { understanding }), /无此题/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：3 份一致写 pass 与 manifest；2 份拒绝', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    assert.throws(() => judgeQuestion('demo', 'C01', { understanding }), (e) => e.exitCode === 1)
    for (const ctx of ['ctx-1', 'ctx-2', 'ctx-3']) recordRun('demo', 'C01', { answer: ['E', 'C'], attemptKind: 'normal', contextId: ctx }, { understanding })
    const out = judgeQuestion('demo', 'C01', { understanding })
    assert.equal(out.status, 'pass')
    const manifest = JSON.parse(readFileSync(join(understanding, 'manifest.json'), 'utf8'))
    assert.equal(manifest.overall, 'pass')
    assert.equal(manifest.questions.C01.status, 'pass')
    assert.equal(manifest.questions.C01.attempts, 3)
    assert.deepEqual(manifest.nodes, {}, '题无 dependsOn 时 nodes 为空')
    const report = statusReport('demo', { understanding })
    assert.equal(report.rows.length, 1)
    assert.equal(report.manifest.overall, 'pass')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：gate 未过时拒写 pass，manifest 落 blocked-gate', () => {
  const { root, understanding } = tempUnderstanding([{ ...QUESTION, gate: { status: 'blocked-gate' } }])
  try {
    for (const ctx of ['ctx-1', 'ctx-2', 'ctx-3']) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx }, { understanding })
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
    for (const ctx of ['ctx-1', 'ctx-2', 'ctx-3']) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx }, { understanding })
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
    for (const ctx of ['ctx-1', 'ctx-2', 'ctx-3']) recordRun('demo', 'C01', { answer: ['C', 'E'], attemptKind: 'normal', contextId: ctx }, { understanding: legacy.understanding })
    assert.throws(() => judgeQuestion('demo', 'C01', { understanding: legacy.understanding }), /不在 PRD §5 现值域：D-锚支撑/)
    writeFileSync(join(legacy.understanding, 'manifest.json'), JSON.stringify({ questions: {} }))
    assert.throws(() => statusReport('demo', { understanding: legacy.understanding }), /不在 PRD §5 现值域：D-锚支撑/)
  } finally {
    rmSync(legacy.root, { recursive: true, force: true })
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
