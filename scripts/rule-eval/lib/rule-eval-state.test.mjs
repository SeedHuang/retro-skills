// rule-eval 状态判定库测试：14 态、完整性边界、报告四态（spec 2026-11-23-rule-eval-state-probe-design）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { classifyRule, completenessKind, loadRuleState } from './rule-eval-state.mjs'
import { TTL_MS, lockPath } from './proc-lock.mjs'

const SRC = join(process.cwd(), 'data', 'docgen', 'models', 'rules', 'jsons', 'evidence-before-conclusion')

/** 复制真实配置（只读源），避免手搓 questions/matrix 触发 checkQuestions 必填/覆盖错误 */
function makeRule({ marker, evidence = false, model = 'M1' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-state-'))
  const rule = 'demo'
  const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
  const copy = (rel) => {
    const to = join(R, rel)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(SRC, rel), to)
  }
  // fact-c06.json / contexts.json 是 understanding/runs 根层文件，按 spec §3.2 不算证据
  for (const rel of ['understanding/questions.json', 'understanding/leaves.json', 'understanding/matrix.json', 'understanding/runs/fact-c06.json', 'understanding/runs/contexts.json', 'execution/tasks.json', 'eval/cases.json', 'eval/answers.json']) copy(rel)
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(process.cwd(), 'output', 'rules', 'evidence-before-conclusion.md'), join(root, 'output', 'rules', `${rule}.md`))
  if (marker === 'match') {
    const sha = createHash('sha256').update(readFileSync(join(root, 'output', 'rules', `${rule}.md`))).digest('hex')
    writeFileSync(join(R, 'rule-hash.json'), JSON.stringify({ rule, rulesPath: `output/rules/${rule}.md`, sha256: sha, evaluatedAt: '2026-11-23T00:00:00Z' }))
  } else if (marker === 'mismatch') {
    writeFileSync(join(R, 'rule-hash.json'), JSON.stringify({ rule, rulesPath: `output/rules/${rule}.md`, sha256: 'a'.repeat(64), evaluatedAt: '2026-11-23T00:00:00Z' }))
  }
  if (evidence) {
    const p = join(R, 'understanding', 'runs', model, 'C01-20261123-01.json')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify({ runId: 'C01-20261123-01', questionId: 'C01', modelId: model, specVersion: 'v2' }))
  }
  return { root, rule, R }
}

test('fresh：无标记无证据', () => {
  const { root, rule } = makeRule()
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'fresh')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('rule-changed：标记不匹配', () => {
  const { root, rule } = makeRule({ marker: 'mismatch' })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'rule-changed')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('legacy-no-marker：无标记但有证据', () => {
  const { root, rule } = makeRule({ evidence: true })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'legacy-no-marker')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ready：标记匹配且无证据', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'ready')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

/** 按 spec §5.4 最小字段路径造一份模型证据；tasks 裁成单任务，便于判 complete */
function seedModel(root, rule, model, mode = 'pass', { stabilityShape = 'object' } = {}) {
  const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
  const U = join(R, 'understanding')
  const E = join(R, 'execution')
  const w = (p, obj) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n') }
  const questions = JSON.parse(readFileSync(join(U, 'questions.json'), 'utf8'))
  const qid = questions.cases[0].id
  const skipped = questions.cases.slice(1).map((c) => c.id)
  w(join(E, 'tasks.json'), { rule, version: 'v14', tasks: [{ id: 'T01' }] })
  const uRuns = [1, 2, 3].map((n) => `${qid}-20261123-0${n}`)
  const eRuns = [1, 2, 3].map((n) => `T01-20261123-0${n}`)
  const keep = mode === 'partial' ? 2 : mode === 'pending' ? 0 : 3
  const uSpec = mode === 'old-version' ? 'v1' : 'v2'
  const eSpec = mode === 'old-version' ? 'v13' : 'v14'
  for (let i = 0; i < keep; i += 1) {
    w(join(U, 'runs', model, `${uRuns[i]}.json`), { runId: uRuns[i], questionId: qid, modelId: model, specVersion: uSpec, attemptNo: i + 1, duration_ms: 100 + i })
    w(join(E, 'runs', model, `${eRuns[i]}.json`), { runId: eRuns[i], taskId: 'T01', modelId: model, specVersion: eSpec, duration_ms: 200 + i })
    for (const rid of ['R1', 'R2', 'R3']) w(join(E, 'replays', model, `${eRuns[i]}-${rid}.json`), { runId: eRuns[i], replayerId: rid, items: {} })
    w(join(E, 'submissions', model, `${eSpec}--T01-E${i + 1}-01.json`), { submissionId: `T01-E${i + 1}-01`, taskId: 'T01', modelId: model, specVersion: eSpec, outcome: 'accepted', linkedRunId: eRuns[i] })
  }
  const status = mode === 'fail' ? 'fail' : 'pass'
  const uStatus = mode === 'pending' ? 'pending' : status
  const uManPath = join(U, 'manifest.json')
  const uMan = existsSync(uManPath) ? JSON.parse(readFileSync(uManPath, 'utf8')) : { questions: {}, models: {} }
  uMan.rule = rule
  uMan.version = 'v2'
  uMan.overall = status
  uMan.skipped = skipped
  uMan.questions[qid] = uMan.questions[qid] ?? { models: {} }
  uMan.questions[qid].models[model] = { status: uStatus, runIds: mode === 'pending' ? [] : keep === 3 ? uRuns : uRuns.slice(0, 2), statusEvidence: {}, attempts: keep, reasons: [] }
  uMan.models[model] = { statusCounts: { [uStatus]: 1 } }
  w(uManPath, uMan)
  const eManPath = join(E, 'manifest.json')
  const eMan = existsSync(eManPath) ? JSON.parse(readFileSync(eManPath, 'utf8')) : { tasks: {}, models: {} }
  eMan.rule = rule
  eMan.version = 'v14'
  eMan.overall = status
  eMan.skipped = []
  eMan.tasks.T01 = eMan.tasks.T01 ?? { models: {} }
  eMan.tasks.T01.models[model] = {
    status,
    runIds: mode === 'pending' ? [] : keep === 3 ? eRuns : eRuns.slice(0, 2),
    runs: eRuns.slice(0, keep).map((rid) => ({ runId: rid, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], machine: { items: {} }, consistent: status === 'pass', passed: status === 'pass' })),
    // judgeTask 现在写数组 [{variant,verdict,sessionId}]；旧 manifest 仍是 {variants,verdicts}
    stability: stabilityShape === 'array'
      ? [
        { variant: 'v1', verdict: 'same', sessionId: 'S1' },
        { variant: 'v2', verdict: 'same', sessionId: 'S2' },
        { variant: 'v3', verdict: 'same', sessionId: 'S3' },
      ]
      : { variants: ['v1', 'v2', 'v3'], verdicts: ['same', 'same', 'same'], valid: true, determinismOnly: false },
    firstPass: true, submissionCount: keep, reasons: [],
  }
  eMan.models[model] = { statusCounts: { [status]: 1 } }
  w(eManPath, eMan)
  w(join(E, 'round-meta.json'), { rule, models: { [model]: { specVersion: 'v14', durationMs: 1234, measure: 'measure-command' } } })
}

test('partial：两个模型一个完整一个 pending，models 分别标注（AC5）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass')
    seedModel(root, rule, 'M2', 'pending')
    const s = loadRuleState(root, rule)
    assert.equal(classifyRule(s).state, 'partial')
    const byModel = Object.fromEntries(s.evidence.models.map((m) => [m.model, m]))
    assert.deepEqual(Object.keys(byModel).sort(), ['M1', 'M2'])
    assert.equal(byModel.M1.kind, 'complete')
    assert.equal(byModel.M2.kind, 'partial')
    assert.notEqual(JSON.stringify(byModel.M1.understanding), JSON.stringify(byModel.M2.understanding))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('evaluated-pass：证据完整且全 pass（AC6）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass')
    const c = classifyRule(loadRuleState(root, rule))
    assert.equal(c.state, 'evaluated-pass')
    assert.equal(c.next[0], `node scripts/rule-eval/eval/rule-report.mjs --rule ${rule}`)
    assert.ok(c.next.every((x) => /status|report/.test(x)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('evaluated-fail：证据完整但有 fail（AC7）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'fail')
    const c = classifyRule(loadRuleState(root, rule))
    assert.equal(c.state, 'evaluated-fail')
    assert.equal(c.next[0], `node scripts/rule-eval/eval/rule-run.mjs status --rule ${rule}`)
    assert.ok(c.next.slice(1).some((x) => /record|replay|judge/.test(x)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('evaluated-pass：稳定性为数组（judgeTask 新格式）也算完整', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass', { stabilityShape: 'array' })
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'evaluated-pass')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('evaluated-fail：数组稳定性 + 判定 fail 算完整', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'fail', { stabilityShape: 'array' })
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'evaluated-fail')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('数组稳定性只有 3 个空对象 → 不算完整（verdict 必须非空）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass', { stabilityShape: 'array' })
    const manPath = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'manifest.json')
    const man = JSON.parse(readFileSync(manPath, 'utf8'))
    man.tasks.T01.models.M1.stability = [{}, {}, {}]
    writeFileSync(manPath, JSON.stringify(man, null, 2))
    assert.notEqual(classifyRule(loadRuleState(root, rule)).state, 'evaluated-pass')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('stale-version：全部证据只属旧 specVersion（AC8 前半）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'old-version')
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'stale-version')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('unknown：manifest 引用不存在的 run（AC13）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass')
    const U = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'understanding')
    const man = JSON.parse(readFileSync(join(U, 'manifest.json'), 'utf8'))
    man.questions[Object.keys(man.questions)[0]].models.M1.runIds = ['C01-20990101-99']
    writeFileSync(join(U, 'manifest.json'), JSON.stringify(man))
    const c = classifyRule(loadRuleState(root, rule))
    assert.equal(c.state, 'unknown')
    assert.ok(c.next[0].startsWith('# 人工排查'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('authored-missing：删 questions.json', () => {
  const { root, rule, R } = makeRule()
  try {
    rmSync(join(R, 'understanding', 'questions.json'))
    const s = loadRuleState(root, rule)
    assert.equal(classifyRule(s).state, 'authored-missing')
    assert.ok(s.authored.missing.some((m) => m.endsWith('questions.json')))
    assert.deepEqual(s.evidence.models, [])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('authored-invalid：自签（signer == author）', () => {
  const { root, rule, R } = makeRule()
  try {
    const p = join(R, 'understanding', 'questions.json')
    const q = JSON.parse(readFileSync(p, 'utf8'))
    const c = q.cases[0]
    c.keySignature.signer = c.keySignature.author
    writeFileSync(p, JSON.stringify(q))
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'authored-invalid')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('marker-malformed：坏 JSON 不崩（AC10）', () => {
  const { root, rule, R } = makeRule()
  try {
    writeFileSync(join(R, 'rule-hash.json'), '{bad json\n')
    const s = loadRuleState(root, rule)
    assert.equal(s.marker.malformed, true)
    assert.equal(s.marker.sha256, null)
    assert.equal(classifyRule(s).state, 'marker-malformed')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('fresh：models=[] 且 report=n/a（AC26）', () => {
  const { root, rule } = makeRule()
  try {
    const s = loadRuleState(root, rule)
    assert.deepEqual(s.evidence.models, [])
    assert.equal(s.report.state, 'n/a')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('runs 不足 3：runIds 齐但 runs 为空 → partial（spec §5.2）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass')
    const p = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'manifest.json')
    const man = JSON.parse(readFileSync(p, 'utf8'))
    man.tasks.T01.models.M1.runs = []
    writeFileSync(p, JSON.stringify(man))
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'partial')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('有证据但 models=[] → unknown（spec §3.3 兜底）', () => {
  const { root, rule, R } = makeRule({ marker: 'match' })
  try {
    const questions = JSON.parse(readFileSync(join(R, 'understanding', 'questions.json'), 'utf8'))
    const skipped = questions.cases.slice(1).map((c) => c.id)
    writeFileSync(join(R, 'understanding', 'manifest.json'), JSON.stringify({ rule, version: 'v2', skipped, questions: {}, models: {} }))
    const s = loadRuleState(root, rule)
    assert.equal(s.evidence.any, true)
    assert.deepEqual(s.evidence.models, [])
    assert.equal(classifyRule(s).state, 'unknown')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('report stale：完整模型缺报告文件，其他文件仍在（P2-O1 / S6-RPT-STALE-01）', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    seedModel(root, rule, 'M1', 'pass')
    seedModel(root, rule, 'M2', 'pass')
    const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20261123120000-demo-four-dim')
    mkdirSync(dir, { recursive: true })
    const p = join(dir, 'rule-four-dim-report-M1.md')
    writeFileSync(p, '# report\n')
    const future = new Date(Date.now() + 60000)
    utimesSync(p, future, future)
    // 报告 mtime 晚于证据，但 M2 数据完整却没有 rule-four-dim-report-M2.md
    assert.equal(loadRuleState(root, rule).report.state, 'stale')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('completenessKind 边界：out-of-spec / status 空 / 复述缺 / 派生缺 / 版本 / 引用缺', () => {
  const okU = { status: 'pass', runIds: ['a', 'b', 'c'] }
  const okE = { status: 'pass', runIds: ['a', 'b', 'c'], runs: [{ replays: ['1', '2', '3'] }, { replays: ['1', '2', '3'] }, { replays: ['1', '2', '3'] }], stability: { verdicts: ['1', '2', '3'] }, firstPass: true, submissionCount: 1 }
  const base = { questionCount: 1, skippedCount: 0, taskCount: 1, uVersion: 'v2', eVersion: 'v9', runLookup: () => 'v2' }
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE] }).kind, 'complete')
  assert.equal(completenessKind({ ...base, uEntries: [{ ...okU, status: 'out-of-spec', runIds: [] }], eEntries: [okE] }).kind, 'complete')
  assert.equal(completenessKind({ ...base, uEntries: [{ ...okU, status: undefined }], eEntries: [okE] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [{ ...okE, runs: [{ replays: ['1', '2'] }, ...okE.runs.slice(1)] }] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [{ ...okE, runs: [] }] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [{ ...okE, firstPass: undefined }] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => 'v8' }).kind, 'stale')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => false }).kind, 'unknown')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], uVersion: 'v9', eVersion: 'v9', runLookup: (rid) => (rid === 'a' ? 'v9' : 'v13') }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => null }).kind, 'partial')
})

test('lock 三态：坏锁 JSON → stale+malformed；活 pid 超 TTL → stale；活 pid 未超期 → live', () => {
  const { root, rule } = makeRule({})
  try {
    const p = lockPath(root, rule)
    mkdirSync(dirname(p), { recursive: true })

    writeFileSync(p, '{bad json')
    assert.deepEqual(loadRuleState(root, rule).lock, { state: 'stale', lockId: null, pid: null, malformed: true })

    writeFileSync(p, JSON.stringify({ lockId: 's1:demo:M1', pid: process.pid, startedAt: new Date(Date.now() - TTL_MS - 60000).toISOString() }))
    assert.equal(loadRuleState(root, rule).lock.state, 'stale')

    writeFileSync(p, JSON.stringify({ lockId: 's1:demo:M1', pid: process.pid, startedAt: new Date().toISOString() }))
    const live = loadRuleState(root, rule).lock
    assert.equal(live.state, 'live')
    assert.equal(live.lockId, 's1:demo:M1')
    assert.equal(live.pid, process.pid)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

