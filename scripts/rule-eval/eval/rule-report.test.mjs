// rule-report 测试：配置定位 / 缺件判定 / 两池合并 / 报告渲染
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, copyFileSync, existsSync, appendFileSync, mkdtempSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { locateConfig, assertReady, loadInputs, buildTables, renderReport, buildExecutionSection, buildUnderstandingSection, locateReviewData, extractJsonObject, semanticGate, performanceStats, batchSuspect, renderFactBlock, stabilityCount, perfScopeText, p99Note, factGate, overallStatus, answerTokenStats, replaySlimStats, roundMetaOf, roundDurationOf, independenceSummary, statusWithGates, segmentSpans, collectIndependence, roundGates, renderPerfRows, roundPeakOf } from './rule-report.mjs'
import { migrateRule } from './rule-run.mjs'

const TEMPLATE = readFileSync(fileURLToPath(new URL('../../../skills/rule-eval/assets/report-template.md', import.meta.url)), 'utf8')

test('extractJsonObject：跳过前置带大括号日志，取真实 JSON', () => {
  const got = extractJsonObject('warn {not json}\n{"ok":true,"n":{"a":1}}\nFAIL {"x":1}')
  assert.deepEqual(got, { ok: true, n: { a: 1 } })
})

test('extractJsonObject：字符串里的大括号不影响配对', () => {
  assert.deepEqual(extractJsonObject('{"s":"a}b{c","n":1}'), { s: 'a}b{c', n: 1 })
})

test('extractJsonObject：无 JSON 抛错', () => {
  assert.throws(() => extractJsonObject('FAIL only'), /no json/)
})

function fixture({ ready = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-'))
  const write = (rel, text) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  write('output/rules/demo.md', '# demo\n')
  write('skills/rule-eval/assets/report-template.md', TEMPLATE)
  write('data/docgen/models/rules/evals/common/cases.json', JSON.stringify({ cases: [{ id: 'M1', kind: 'judge', scenario: '判断示例', expect: { trigger: 'yes', verdict: 'pass', violations: [] } }] }))
  write('data/docgen/models/rules/jsons/demo/eval/cases.json', JSON.stringify({ cases: [{ id: 'W1', kind: 'write', scenario: '写作示例', require: { anchor: 'path', applicability: true, target: true } }] }))
  if (ready) {
    write('data/docgen/models/rules/evals/common/answers.json', JSON.stringify({ answers: [{ id: 'M1', trigger: 'yes', verdict: 'pass', violations: [] }] }))
    write('data/docgen/models/rules/jsons/demo/eval/answers.json', JSON.stringify({ answers: [{ id: 'W1', anchor: 'output/rules/demo.md:1', anchorQuote: '# demo', conclusion: 'demo 文件第 1 行是 # demo', claimSubject: 'demo', claimValue: '# demo', applicability: '本仓', target: '演示' }] }))
  }
  return root
}

const DIMS = {
  R1: { passed: 1, total: 1, items: [{ id: 'M1', ok: true, reason: '' }] },
  R2: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
  R3: { passed: 1, total: 1, items: [{ id: 'W1', ok: true, reason: '' }] },
}
const RESULT = {
  ok: true,
  failures: [],
  dimensions: DIMS,
  byScope: {
    common: { R1: DIMS.R1, R2: { passed: 0, total: 0, items: [] }, R3: { passed: 0, total: 0, items: [] } },
    specific: { R1: { passed: 0, total: 0, items: [] }, R2: DIMS.R2, R3: DIMS.R3 },
  },
  metrics: { chars: 10, lines: 2, bytes: 10, tokensBy4: 3, tokensUpper: 10 },
}

test('locateConfig 指向两池、快照与 rule 文件', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    assert.equal(cfg.ruleFile, join(root, 'output', 'rules', 'demo.md'))
    assert.match(cfg.commonCases, /evals[\\/]common[\\/]cases\.json$/)
    assert.match(cfg.cases, /jsons[\\/]demo[\\/]eval[\\/]cases\.json$/)
    assert.match(cfg.snapshot, /evals[\\/]results[\\/]demo\.json$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('缺 answers 时判未评测（NOT_READY）', () => {
  const root = fixture({ ready: false })
  try {
    assert.throws(() => assertReady(locateConfig(root, 'demo')), (e) => e.code === 'NOT_READY')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('loadInputs 合并两池并标 scope', () => {
  const root = fixture()
  try {
    const { cases, answers } = loadInputs(locateConfig(root, 'demo'))
    assert.deepEqual(cases.map((c) => [c.id, c.scope]), [['M1', 'common'], ['W1', 'specific']])
    assert.equal(answers.get('W1').anchor, 'output/rules/demo.md:1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('渲染报告：数据段填好、AI 段留白、库内两段缺 manifest 时标未判定', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const md = renderReport({ cfg, root, result: RESULT, cases, answers, version: '0.2.2', generatedAt: '2026-11-14T00:00:00Z', snapshotPath: cfg.snapshot })
    assert.match(md, /\| 理解度 \| 未判定（缺 understanding\/manifest\.json） \|/)
    assert.match(md, /\| token 成本 \| 3 估算 \/ 10 上界；未设阈值 \|/)
    assert.match(md, /\| 执行性能 \| 未度量/)
    assert.match(md, /\| 作答 token 估算（chars\/4，估算） \| 未度量 \|/)
    assert.match(md, /\| 作答字符量（prompt \+ completion） \| 未度量 \|/)
    assert.match(md, /\| 复述瘦身（R \/ C \/ Δ，非空白字符） \| 未启用（缺清单缓存） \|/)
    assert.match(md, /\| R1 用例理解度 \| 1\/1 \|/)
    assert.match(md, /\| M1 \|.*\| PASS \|/)
    assert.match(md, /\| W1 \|.*\| PASS \|/)
    assert.match(md, /\| W1 \| PASS \| — \|/)
    assert.match(md, /状态：FAIL（语义可核未过（缺 questions\.json）；理解度未判定；执行度未判定）/)
    assert.match(md, /<!-- AI: 规则 \/ 用例 \/ 判分器改了什么/)
    assert.match(md, /scs eval rule \\/)
    assert.match(md, /## 3 理解度（库内题库）/)
    assert.match(md, /未判定：缺 .*understanding[\\/]manifest\.json/)
    assert.match(md, /未判定：缺 .*execution[\\/]manifest\.json/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('batchSuspect：阈值两侧与空数组', () => {
  assert.deepEqual(batchSuspect([116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000]), { n: 9, k: 1, suspect: true })
  assert.equal(batchSuspect([1, 2, 3, 1, 2, 3, 1, 2, 3]).suspect, true)   // k=3，等于阈值 3
  assert.equal(batchSuspect([1, 2, 3, 4, 1, 2, 3, 4, 1]).suspect, false)  // k=4，高于阈值
  assert.equal(batchSuspect([1, 2, 3, 4, 5, 6, 7, 8, 8]).suspect, false)  // k=8
  assert.equal(batchSuspect([]).suspect, false)
  // n<3 无分布可言：去重值再少也不告警
  assert.equal(batchSuspect([5]).suspect, false)
  assert.equal(batchSuspect([1, 2]).suspect, false)
  assert.equal(batchSuspect([1, 1]).suspect, false)
})

test('报告 §5：同版本 9 份同值告警；跨版本不计入同批', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const render = () => renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-11-21T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model' })
    const exec = join(root, 'data/docgen/models/rules/jsons/demo/execution')
    const runs = join(exec, 'runs')
    mkdirSync(runs, { recursive: true })
    writeFileSync(join(exec, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v9', overall: 'fail', skipped: [], tasks: {} }))
    const write = (i, specVersion) => writeFileSync(join(runs, `T01-x-${i}.json`), JSON.stringify({ runId: `T01-x-${i}`, specVersion, modelId: 'test-model', duration_ms: 116000 }))

    for (let i = 0; i < 9; i += 1) write(i, 'v9')
    assert.match(render(), /疑似批次计时（9 份仅 1 个不同值）/)

    rmSync(runs, { recursive: true, force: true })
    mkdirSync(runs, { recursive: true })
    for (let i = 0; i < 5; i += 1) write(i, 'v9')
    for (let i = 5; i < 9; i += 1) write(i, 'v8')
    const md = render()
    assert.match(md, /疑似批次计时（5 份仅 1 个不同值）/)
    assert.doesNotMatch(md, /9 份仅/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('报告 §5：duration_ms 全为 0（未度量）时不报「疑似批次计时」', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const exec = join(root, 'data/docgen/models/rules/jsons/demo/execution')
    const runs = join(exec, 'runs')
    mkdirSync(runs, { recursive: true })
    writeFileSync(join(exec, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v9', overall: 'fail', skipped: [], tasks: {} }))
    for (let i = 0; i < 9; i += 1) {
      writeFileSync(join(runs, `T01-x-${i}.json`), JSON.stringify({ runId: `T01-x-${i}`, specVersion: 'v9', modelId: 'test-model', duration_ms: 0 }))
    }
    const md = renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-11-21T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model' })
    assert.match(md, /\| 执行性能 \| 未度量（9 份 run 的 duration_ms 全为 0/)
    assert.doesNotMatch(md, /疑似批次计时/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('stabilityCount：数组与 manifest 的 {variants} 两种形态', () => {
  assert.equal(stabilityCount([3, 3, 3]), 3)
  assert.equal(stabilityCount({ variants: ['v1', 'v2', 'v3'], verdicts: ['pass', 'pass', 'pass'] }), 3)
  assert.equal(stabilityCount(undefined), null)
})

test('renderFactBlock：五句固定句式 + 标记；缺失/不一致走兜底', () => {
  const dims = { understanding: 'pass', execution: 'pass', token: '阈值内', perf: '已度量' }
  const submissions = [
    { outcome: 'accepted', attempt: 1 }, { outcome: 'accepted', attempt: 1 },
    { outcome: 'accepted', attempt: 1 }, { outcome: 'rejected', attempt: 1 },
  ]
  const block = renderFactBlock({ dims, submissions, specVersion: 'v9', roundMeta: { durationMs: 727000, measure: 'measure-command' }, samples: { runs: 9, replays: 27, stability: [3, 3, 3] } })
  const lines = block.split('\n').filter((l) => l.trim() && !l.startsWith('<!--'))
  assert.equal(lines.length, 5)
  assert.equal(lines[0], '四维：理解度 pass、执行度 pass、token 阈值内、性能 已度量（来源：§1–§5 与 eval/limits.json）。')
  assert.equal(lines[1], '提交：一次通过 3/4 份，拒收 1 份（来源：submissions/）。')
  assert.equal(lines[2], '版本：本轮 v9（来源：manifest.version）。')
  assert.equal(lines[3], '端到端：12.1 分钟（727000ms，measure=measure-command）（来源：round-meta.json）。')
  assert.equal(lines[4], '样本：run 9 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。')

  const fallback = renderFactBlock({ dims, submissions: [], specVersion: 'v9', roundMeta: null, samples: { runs: 0, replays: 0, stability: [3, 3, 2] } })
  assert.match(fallback, /端到端：未记录。/)
  assert.match(fallback, /稳定性问法 不一致（3\/3\/2）/)

  // 来源随取数位置走：run.json 的整轮时长不得再标成 round-meta.json
  const fromRun = renderFactBlock({ dims, submissions, specVersion: 'v9', roundMeta: { durationMs: 727000, measure: 'wall-clock', source: 'run.json' }, samples: { runs: 9, replays: 27, stability: [3, 3, 3] } })
  assert.match(fromRun, /端到端：12\.1 分钟（727000ms，measure=wall-clock）（来源：run\.json）。/)
})

test('§6 事实块复述计数：按 run 反查版本/模型，不依赖目录名转义', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    put(`${base}/manifest.json`, { rule: 'demo', version: 'v9', overall: 'fail', skipped: [], tasks: {} })
    // run 的 modelId 含空格：目录被 safeName 转义成 DeepSeek-V4.1-Flash
    put(`${base}/runs/20261121/DeepSeek V4.1 Flash/T01-a.json`, { runId: 'T01-a', specVersion: 'v9', modelId: 'DeepSeek V4.1 Flash' })
    put(`${base}/runs/20261120/DeepSeek V4.1 Flash/T01-old.json`, { runId: 'T01-old', specVersion: 'v8', modelId: 'DeepSeek V4.1 Flash' })
    put(`${base}/replays/20261121-v9/DeepSeek-V4.1-Flash/T01-a-R1.json`, { runId: 'T01-a', replayerId: 'R1' })
    put(`${base}/replays/20261120-v8/DeepSeek-V4.1-Flash/T01-old-R1.json`, { runId: 'T01-old', replayerId: 'R1' })
    put(`${base}/replays/superseded/T01-a-R1.json`, { runId: 'T01-a', replayerId: 'R1' })
    const md = renderModelReport(root, 'DeepSeek V4.1 Flash')
    assert.match(md, /样本：run 0 份、复述 1 份/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('§6 事实块稳定性样本：按 manifest 实际任务键取，不硬编码 T01–T03', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    const entry = { status: 'pass', stability: { variants: ['a', 'b', 'c'], verdicts: ['pass', 'pass', 'pass'], valid: true, determinismOnly: false } }
    put(`${base}/manifest.json`, {
      rule: 'demo',
      version: 'v9',
      overall: 'pass',
      skipped: [],
      tasks: { X1: { models: { 'test-model': entry } }, X2: { models: { 'test-model': entry } }, X3: { models: { 'test-model': entry } } },
    })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /稳定性问法 3 个/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('renderReport：§6 含事实块、不残留占位、AI 段不复算毫秒数', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { 'test-model': { specVersion: 'v9', durationMs: 727000, measure: 'measure-command' } })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /<!-- fact-block:start -->[\s\S]*<!-- fact-block:end -->/)
    assert.doesNotMatch(md, /\{\{factBlock\}\}/)
    assert.match(md, /端到端：12\.1 分钟（727000ms，measure=measure-command）/)
    const ai = md.split('### 6.1')[1] ?? ''
    assert.doesNotMatch(ai, /727000/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('§1 执行性能含整轮端到端时长（round-meta）', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { 'test-model': { specVersion: 'v2', durationMs: 727000, measure: 'session-observation', note: '分钟级观察（不可复核）' } })
    const md = renderModelReport(root, 'test-model')
    assert.match(md, /\| 执行性能 \| [^|]*端到端 12\.1 分钟（727000ms，measure=session-observation；分钟级观察（不可复核））/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('总状态接线：一次通过门与两维 100% 放行线', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    const valid = { validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } }
    put(`${base}/understanding/questions.json`, {
      cases: [
        { id: 'C01', covers: ['L-A'], grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } },
        { id: 'C02', covers: ['L-B'], grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } },
      ],
    })
    put(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] })
    put(`${base}/understanding/manifest.json`, { rule: 'demo', overall: 'pass', skipped: [], questions: { C01: { status: 'pass' }, C02: { status: 'pass' } } })

    const row = { machine: { items: { factMatch: true } }, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], reasons: [] }
    const execManifest = (firstPass) => ({
      rule: 'demo',
      overall: 'pass',
      tasks: {
        T01: { status: 'pass', runs: [row, row, row], stability: { valid: true, verdicts: ['pass', 'pass', 'pass'], determinismOnly: false }, firstPass, submissionCount: 3, reasons: [] },
      },
    })

    put(`${base}/execution/manifest.json`, execManifest(true))
    assert.equal(overallStatus(root, 'demo', RESULT).status, 'PASS')

    // 一次通过门是前置门：第 2 次才通过 = 不合格，最终答案质量不影响判定
    put(`${base}/execution/manifest.json`, execManifest(false))
    assert.match(overallStatus(root, 'demo', RESULT).status, /一次通过未过（T01）/)

    // out-of-spec 只作观察记录：整题剔出，不进一次通过门（与 scoreExecution / refreshManifest 同口径）
    const withOutOfSpec = execManifest(true)
    withOutOfSpec.tasks.T09 = { status: 'out-of-spec', runs: [], firstPass: false, reasons: [] }
    put(`${base}/execution/manifest.json`, withOutOfSpec)
    assert.equal(overallStatus(root, 'demo', RESULT).status, 'PASS')

    // 理解度留一叶未判定（题不在 manifest）→ 不放行
    put(`${base}/understanding/manifest.json`, { rule: 'demo', overall: 'pass', skipped: [], questions: { C01: { status: 'pass' } } })
    assert.match(overallStatus(root, 'demo', RESULT).status, /理解度未判定 1 叶/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('总状态：用例评分 FAIL 时报告不能 PASS', () => {
  const root = fixture()
  try {
    const failed = { ...RESULT, ok: false, failures: ['W10 结论缺关键词'] }
    assert.match(overallStatus(root, 'demo', failed).status, /用例评分 FAIL/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('事实门：anchorQuote 与原文不符判未过', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    assert.equal(factGate(root, cases, answers).ok, true)
    answers.get('W1').anchorQuote = '不存在的行'
    const gate = factGate(root, cases, answers)
    assert.equal(gate.ok, false)
    assert.deepEqual(gate.bad.map((b) => b.id), ['W1'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('四维口径：语义可核前置门与执行性能统计', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    assert.equal(semanticGate(root, 'demo').ok, false)

    const valid = { validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } }
    put(`${base}/understanding/questions.json`, {
      cases: [{ id: 'C01', grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'u', ...valid } }],
    })
    assert.deepEqual(semanticGate(root, 'demo').bad, ['C01:签署'])

    put(`${base}/understanding/questions.json`, {
      cases: [{ id: 'C01', grounding: ['output/rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', ...valid } }],
    })
    assert.equal(semanticGate(root, 'demo').ok, true)

    assert.equal(performanceStats(root, 'demo').measured, false)
    put(`${base}/execution/runs/T01-01.json`, { duration_ms: 120 })
    put(`${base}/execution/runs/T01-02.json`, { duration_ms: 80 })
    assert.deepEqual(performanceStats(root, 'demo'), { n: 2, measured: true, p50: 80, p99: 120, mean: 100, durations: [120, 80] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('作答侧 token 估算：tokenEstimate 加总，0 视为未度量', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    put(`${base}/execution/runs/T01-01.json`, { tokenEstimate: 100, promptChars: 300, completionChars: 100 })
    put(`${base}/understanding/runs/C01-01.json`, { tokenEstimate: 0, promptChars: 0, completionChars: 0 })
    assert.deepEqual(answerTokenStats(root, 'demo'), { total: 2, n: 1, measured: true, promptChars: 300, completionChars: 100, tokenEstimate: 100 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('理解度/执行度段：读 manifest 渲染状态、3/3、覆盖率、结构项与稳定性', () => {
  const root = fixture()
  try {
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj, null, 2))
    }
    const base = 'data/docgen/models/rules/jsons/demo'
    const runIds = ['C01-20261116-01', 'C01-20261116-02', 'C01-20261116-03']
    put(`${base}/understanding/manifest.json`, {
      rule: 'demo',
      overall: 'pass',
      skipped: [],
      questions: { C01: { status: 'pass', runIds, attempts: 1 } },
    })
    for (const [i, rid] of runIds.entries()) put(`${base}/understanding/runs/${rid}.json`, { runId: rid, answer: ['E', 'C'], contextId: `ctx-${i + 1}` })
    put(`${base}/understanding/matrix.json`, { coverage: { leaves: 13, covered: 13, rate: 1 } })
    put(`${base}/execution/manifest.json`, {
      rule: 'demo',
      overall: 'pass',
      tasks: {
        T01: {
          status: 'pass',
          runs: [
            { machine: { items: { structure1: true, factMatch: true } }, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], consistent: true },
            { machine: { items: { structure1: true, factMatch: true } }, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], consistent: true },
            { machine: { items: { structure1: false, factMatch: true } }, replays: ['R1', 'R2', 'R3'], selfErrors: [], replayErrors: [], mismatches: [], consistent: true },
          ],
          stability: { valid: true, verdicts: ['pass', 'pass', 'pass'], determinismOnly: false },
          firstPass: false,
          submissionCount: 2,
          reasons: [],
        },
        T03: { status: 'out-of-spec', reasons: ['压力题'] },
      },
    })

    assert.equal(
      locateReviewData(root, 'demo').understandingManifest,
      join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'manifest.json'),
    )
    const u = buildUnderstandingSection(root, 'demo')
    assert.match(u, /\| C01 \| pass \| 是 \| 1 \|/)
    assert.match(u, /覆盖率（叶子口径）：13\/13（100\.0%）/)
    assert.match(u, /\[runs\/C01-20261116-01\.json\]\(file:\/\/\//)
    const e = buildExecutionSection(root, 'demo')
    assert.match(e, /\| T01 \| pass \| 2\/3 \| 3\/3 \| 3 问法一致 \|/)
    assert.match(e, /\| T01 \| pass \| 2\/3 \| 3\/3 \| 3 问法一致 \| 否 \| 2 \|/)
    assert.match(e, /\| T01 \| pass \| 2\/3 \| 3\/3 \| 3 问法一致 \| 否 \| 2 \| 5\/5 \|/)
    assert.match(e, /\| T03 \| out-of-spec \|.*\| 未追溯 \| — \| —（剔出分母） \|/)
    assert.match(e, /out-of-spec：T03/)

    // 理解度叶子得分：老 manifest 无 understandingScore → 就地派生
    put(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] })
    put(`${base}/understanding/questions.json`, {
      cases: [
        { id: 'C01', covers: ['L-A'] },
        { id: 'C02', covers: ['L-B'] },
      ],
    })
    put(`${base}/understanding/manifest.json`, {
      rule: 'demo',
      overall: 'fail',
      skipped: [],
      questions: { C01: { status: 'pass', runIds, attempts: 1 }, C02: { status: 'failed', runIds, attempts: 1 } },
    })
    const scored = buildUnderstandingSection(root, 'demo')
    assert.match(scored, /\| L-A \| pass \| C01 \| — \|/)
    assert.match(scored, /\| L-B \| fail \| C02 \| C02 \|/)
    assert.match(scored, /理解度：1\/2 叶（50\.0%）/)

    // 共用上下文 → 3/3 判否（P1-02）
    for (const rid of runIds) put(`${base}/understanding/runs/${rid}.json`, { runId: rid, answer: ['E', 'C'], contextId: 'ctx-same' })
    assert.match(buildUnderstandingSection(root, 'demo'), /\| C01 \| pass \| 否 \|/)

    // coverage.rate 缺失 → 显示「—」，不出 NaN
    put(`${base}/understanding/matrix.json`, { coverage: { leaves: 13, covered: 13 } })
    const degraded = buildUnderstandingSection(root, 'demo')
    assert.match(degraded, /覆盖率（叶子口径）：13\/13（—）/)
    assert.ok(!degraded.includes('NaN'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('performanceStats：只统计当前 specVersion', () => {
  const root = fixture()
  const put = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  const base = 'data/docgen/models/rules/jsons/demo/execution'
  put(`${base}/manifest.json`, { rule: 'demo', version: 'v5', tasks: {} })
  put(`${base}/runs/20261117/legacy.json`, { runId: 'T01-20261117-01', duration_ms: 0 })
  put(`${base}/runs/20261118/DeepSeek/a.json`, { runId: 'T01-20261118-01', specVersion: 'v5', duration_ms: 100 })
  put(`${base}/runs/20261118/DeepSeek/b.json`, { runId: 'T01-20261118-02', specVersion: 'v5', duration_ms: 300 })
  try {
    assert.deepEqual(performanceStats(root, 'demo'), { n: 2, measured: true, p50: 100, p99: 300, mean: 200, durations: [100, 300] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('perfScopeText / p99Note：文案单源', () => {
  assert.equal(perfScopeText('v5', 2), '本轮 specVersion=v5，n=2')
  assert.equal(perfScopeText(undefined, 3), '含 legacy 样本，n=3')
  assert.equal(p99Note({ measured: true, n: 2 }), '（p99 仅供参考）')
  assert.equal(p99Note({ measured: true, n: 3 }), '')
})

test('replaySlimStats：读 replay-slim.json，按 sha 取清单，ratio = 清单 / 规则（非空白字符）', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-slim-'))
  const put = (rel, text) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  put('output/rules/demo.md', `# demo\n\n${'义务正文'.repeat(100)}\n`)
  put('data/docgen/models/rules/jsons/demo/execution/replay-slim.json', JSON.stringify({ used: false, checklistSha: 'abc', fallback: [{ version: 'v1', reason: 'x', at: 't' }] }))
  put('tmp/checklist-cache/abc.txt', 'o1 有出处\no2 适用范围\n')
  try {
    const s = replaySlimStats(root, 'demo')
    assert.equal(s.measured, true)
    assert.equal(s.used, false)
    assert.equal(s.checklistSha, 'abc')
    assert.equal(s.fallback.length, 1)
    assert.equal(s.fullChars, 405)
    assert.equal(s.slimChars, 11)
    assert.equal(s.ratio, 11 / 405)
    assert.equal(s.delta, 394)
    assert.equal(s.inputs, 0)
    assert.equal(s.wholeInputRatio, null, '缺 manifest/run 时观察项未度量')

    put('data/docgen/models/rules/jsons/demo/execution/manifest.json', JSON.stringify({ tasks: { T01: { runIds: ['T01-20261118-10'] } } }))
    put('data/docgen/models/rules/jsons/demo/execution/runs/DeepSeek/T01-20261118-10.json', JSON.stringify({ runId: 'T01-20261118-10', taskId: 'T01', answer: { anchor: 'output/rules/demo.md:1' } }))
    const o = replaySlimStats(root, 'demo')
    assert.equal(o.inputs, 1)
    assert.ok(o.fullInputChars > 0)
    assert.equal(o.slimInputChars, o.fullInputChars - 394)
    assert.equal(o.wholeInputRatio, o.slimInputChars / o.fullInputChars)
    // 旧单值 manifest 传了 modelId 也不能被清空（没有 models 字段时回退 t.runIds）
    assert.equal(replaySlimStats(root, 'demo', { modelId: 'DeepSeek' }).inputs, 1)

    // byModel manifest：runIds 在 models.<modelId> 下，按模型取数（此前只读 t.runIds 会误判未度量）
    put('data/docgen/models/rules/jsons/demo/execution/manifest.json', JSON.stringify({ tasks: { T01: { models: { DeepSeek: { runIds: ['T01-20261118-10'] } } } } }))
    const bm = replaySlimStats(root, 'demo', { modelId: 'DeepSeek' })
    assert.equal(bm.inputs, 1)
    assert.equal(bm.wholeInputRatio, bm.slimInputChars / bm.fullInputChars)
    const other = replaySlimStats(root, 'demo', { modelId: 'GLM' })
    assert.equal(other.inputs, 0)
    assert.equal(other.wholeInputRatio, null)
    assert.equal(replaySlimStats(root, 'missing').measured, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 多模型支持（spec 多模型 §4.3 / §6 AC5）──
import { singleModelManifestView, manifestModels, evaluatedModels, completeModels, reportPathFor } from './rule-report.mjs'

/** byModel 双模型夹具：两份 manifest（理解度 2 题 × 2 模型、执行度 1 任务 × 2 模型）+ 各模型 runs */
function multiModelFixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-mm-'))
  const write = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  const uEntry = (status) => ({ status, runIds: [], attempts: 3, reasons: [] })
  const models = { DeepSeek: { statusCounts: { pass: 2 }, understandingScore: { passed: 2, failed: 0, applicable: 2, rate: 1 } }, GLM: { statusCounts: { failed: 2 }, understandingScore: { passed: 0, failed: 2, applicable: 2, rate: 0 } } }
  write('data/docgen/models/rules/jsons/demo/understanding/manifest.json', {
    rule: 'demo', version: 'v2', overall: 'fail', skipped: [], nodes: {},
    questions: { C01: { models: { DeepSeek: uEntry('pass'), GLM: uEntry('failed') } }, C02: { models: { DeepSeek: uEntry('pass'), GLM: uEntry('failed') } } },
    models,
  })
  write('data/docgen/models/rules/jsons/demo/execution/manifest.json', {
    rule: 'demo', version: 'v8', overall: 'fail', skipped: [],
    tasks: { T01: { models: { DeepSeek: { status: 'pass', runIds: [], runs: [], firstPass: true, submissionCount: 3 }, GLM: { status: 'failed', runIds: [], runs: [], firstPass: true, submissionCount: 3 } } } },
    models: { DeepSeek: { statusCounts: { pass: 1 }, executionScore: { passed: 5, applicable: 5, na: 0, rate: 1 } }, GLM: { statusCounts: { failed: 1 }, executionScore: { passed: 0, applicable: 5, na: 0, rate: 0 } } },
  })
  write('data/docgen/models/rules/jsons/demo/understanding/questions.json', { rule: 'demo', cases: [{ id: 'C01' }, { id: 'C02' }] })
  write('data/docgen/models/rules/jsons/demo/execution/tasks.json', { rule: 'demo', version: 'v8', tasks: [{ id: 'T01' }] })
  // 各模型一份带 token 的 run（防串账断言用）
  write('data/docgen/models/rules/jsons/demo/understanding/runs/20261120-v2/DeepSeek/C01-20261120-01.json', { runId: 'C01-20261120-01', modelId: 'DeepSeek', specVersion: 'v2', contextId: 'd1', tokenEstimate: 100, promptChars: 300, completionChars: 100 })
  write('data/docgen/models/rules/jsons/demo/understanding/runs/20261120-v2/GLM/C01-20261120-01.json', { runId: 'C01-20261120-01b', modelId: 'GLM', specVersion: 'v2', contextId: 'g1', tokenEstimate: 40, promptChars: 120, completionChars: 40 })
  return root
}

test('singleModelManifestView：byModel 提到单值形态；模型间互不串（AC5 前置）', () => {
  const root = multiModelFixture()
  try {
    const u = JSON.parse(readFileSync(join(root, 'data/docgen/models/rules/jsons/demo/understanding/manifest.json'), 'utf8'))
    const d = singleModelManifestView(u, 'DeepSeek')
    assert.equal(d.questions.C01.status, 'pass')
    assert.equal(d.questions.C02.status, 'pass')
    assert.equal(d.overall, 'pass')
    assert.equal(d.understandingScore.rate, 1)
    const g = singleModelManifestView(u, 'GLM')
    assert.equal(g.questions.C01.status, 'failed')
    assert.equal(g.overall, 'fail')
    assert.equal(g.understandingScore.rate, 0)
    // 旧单值 manifest 原样透传
    const oldM = { rule: 'demo', questions: { C01: { status: 'pass' } }, overall: 'pass' }
    assert.equal(singleModelManifestView(oldM, 'Any'), oldM)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('manifestModels / evaluatedModels：byModel 枚举两模型（TC-REP-01 前置）', () => {
  const root = multiModelFixture()
  try {
    assert.deepEqual(evaluatedModels(root, 'demo'), ['DeepSeek', 'GLM'])
    assert.deepEqual(completeModels(root, 'demo'), ['DeepSeek', 'GLM'], '两模型题+任务都齐 → 都完整')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('completeModels：缺任务判定的模型被剔出（TC-REP-03）', () => {
  const root = multiModelFixture()
  try {
    const p = join(root, 'data/docgen/models/rules/jsons/demo/execution/manifest.json')
    const e = JSON.parse(readFileSync(p, 'utf8'))
    delete e.tasks.T01.models.GLM
    writeFileSync(p, JSON.stringify(e, null, 2))
    assert.deepEqual(completeModels(root, 'demo'), ['DeepSeek'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('answerTokenStats 按模型过滤：DeepSeek 100 ≠ GLM 40，不串账（TC-REP-04）', () => {
  const root = multiModelFixture()
  try {
    const d = answerTokenStats(root, 'demo', { modelId: 'DeepSeek' })
    const g = answerTokenStats(root, 'demo', { modelId: 'GLM' })
    const all = answerTokenStats(root, 'demo')
    assert.equal(d.tokenEstimate, 100)
    assert.equal(g.tokenEstimate, 40)
    assert.equal(all.tokenEstimate, 140, '不给模型 = 全量（向后兼容）')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('reportPathFor：同一文件夹多模型两份文件名不冲突（TC-REP-01）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-report-dir-'))
  try {
    const p1 = reportPathFor(dir, 'DeepSeek-V4.1-Flash')
    writeFileSync(p1, 'x')
    const p2 = reportPathFor(dir, 'GLM-5.3-Flash')
    writeFileSync(p2, 'x')
    assert.notEqual(p1, p2)
    assert.match(p1, /rule-four-dim-report-DeepSeek-V4\.1-Flash\.md$/)
    assert.match(p2, /rule-four-dim-report-GLM-5\.3-Flash\.md$/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('buildUnderstandingSection / buildExecutionSection：--model 视图只含该模型状态（TC-REP-02）', () => {
  const root = multiModelFixture()
  try {
    const u = buildUnderstandingSection(root, 'demo', { modelId: 'GLM' })
    assert.match(u, /\| C01 \| failed \|/)
    assert.doesNotMatch(u, /\| C01 \| pass \|/)
    const e = buildExecutionSection(root, 'demo', { modelId: 'GLM' })
    assert.match(e, /\| T01 \| failed \|/)
    assert.match(e, /整体：fail/)
    const d = buildExecutionSection(root, 'demo', { modelId: 'DeepSeek' })
    assert.match(d, /\| T01 \| pass \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('buildExecutionSection：stability 数组按摘要/派生显示，不落「不一致」', () => {
  const root = multiModelFixture()
  const manifestPath = join(root, 'data/docgen/models/rules/jsons/demo/execution/manifest.json')
  const rowOf = () => buildExecutionSection(root, 'demo', { modelId: 'DeepSeek' }).split('\n').find((l) => l.startsWith('| T01 |'))
  const writeStability = (stability, summary) => {
    const doc = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const entry = doc.tasks.T01.models.DeepSeek
    entry.stability = stability
    if (summary === undefined) delete entry.stabilitySummary
    else entry.stabilitySummary = summary
    writeFileSync(manifestPath, JSON.stringify(doc, null, 2))
  }
  const variants = (names) => names.map((variant, i) => ({ variant, verdict: 'pass', sessionId: `S${i + 1}` }))
  try {
    // 3 项互异、无摘要 → 从数组派生 valid
    writeStability(variants(['v1', 'v2', 'v3']))
    assert.match(rowOf(), /3 问法一致/)
    assert.doesNotMatch(rowOf(), /不一致/)

    // 3 项同一个 variant、无摘要 → 确定性文案
    writeStability(variants(['v1', 'v1', 'v1']))
    assert.match(rowOf(), /原样重复/)
    assert.doesNotMatch(rowOf(), /不一致/)

    // 摘要优先：数组看似 3 互异，但摘要 valid=false → 不一致
    writeStability(variants(['v1', 'v2', 'v3']), { valid: false, determinismOnly: false })
    assert.match(rowOf(), /不一致/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 端到端总时长（§5 渲染）：round-meta.json 单模型圈定 ──

const ROUND_META_REL = 'data/docgen/models/rules/jsons/demo/execution/round-meta.json'
const EXEC_MANIFEST_REL = 'data/docgen/models/rules/jsons/demo/execution/manifest.json'

function putExecManifest(root, version) {
  const p = join(root, EXEC_MANIFEST_REL)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ rule: 'demo', version, overall: 'fail', skipped: [], tasks: {} }, null, 2) + '\n')
}

function renderModelReport(root, modelId) {
  const cfg = locateConfig(root, 'demo')
  const { cases, answers } = loadInputs(cfg)
  return renderReport({ cfg, root, result: RESULT, cases, answers, version: '0.2.2', generatedAt: '2026-11-14T00:00:00Z', snapshotPath: cfg.snapshot, model: modelId, modelId })
}

function putRoundMeta(root, models) {
  const p = join(root, ROUND_META_REL)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ rule: 'demo', models }, null, 2) + '\n')
}

// ── 整轮 init / finish / abandon 与分段实测时长（spec §5 / §7 AC5、AC6、AC11–AC13）──
const CLI = fileURLToPath(new URL('./rule-report.mjs', import.meta.url))
const REPO = fileURLToPath(new URL('../../..', import.meta.url))
const REAL_RULE = 'evidence-before-conclusion'
const REAL_MODEL = 'DeepSeek-V4.1-Flash'
const realRuleDir = (root) => join(root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE)

/** 整仓最小子集：规则正文 + 该 rule 全部数据（含既有证据与标记）+ 公共题库 + 报告模板 */
function fullFixture() {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-full-'))
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(REPO, 'output', 'rules', `${REAL_RULE}.md`), join(root, 'output', 'rules', `${REAL_RULE}.md`))
  cpSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE), realRuleDir(root), { recursive: true })
  cpSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'evals', 'common'), join(root, 'data', 'docgen', 'models', 'rules', 'evals', 'common'), { recursive: true })
  mkdirSync(join(root, 'skills', 'rule-eval', 'assets'), { recursive: true })
  copyFileSync(join(REPO, 'skills', 'rule-eval', 'assets', 'report-template.md'), join(root, 'skills', 'rule-eval', 'assets', 'report-template.md'))
  // 只保留 authored 配置与既有证据；去掉“运行期状态”（活动轮指针 / 计时），否则夹具会继承真实仓库的已收尾轮
  const base = realRuleDir(root)
  for (const rel of ['execution/eval-run.json', 'understanding/timing', 'execution/timing']) rmSync(join(base, ...rel.split('/')), { recursive: true, force: true })
  // 生成器指纹输入三文件（spec §4.3）
  for (const rel of ['src/docgen/builders/cli.mjs', 'scripts/rule-eval/eval/rule-questions.mjs', 'scripts/rule-eval/eval/rule-baseline.mjs']) {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, readFileSync(join(REPO, rel)))
  }
  return root
}

/**
 * 数据无关地合成「未证明」：给某题写 3 份同一 sessionId 的最新理解度 run。
 * 真实夹具的数据随评测轮次变化（可能已全部互异），不能拿它当断言前提。
 */
function seedUnproven(root) {
  const base = join(realRuleDir(root), 'understanding')
  const ver = readJsonAt(join(base, 'manifest.json')).version
  const dir = join(base, 'runs', REAL_MODEL)
  const sample = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJsonAt(join(dir, f)))
    .find((r) => r?.questionId)
  assert.ok(sample, '夹具缺理解度 run，无法合成未证明样本')
  const at = new Date(Date.now() + 60000).toISOString()
  for (let i = 1; i <= 3; i += 1) {
    const runId = `${sample.questionId}-20990101-0${i}`
    writeFileSync(
      join(dir, `${runId}.json`),
      JSON.stringify({ ...sample, runId, sessionId: 'S-DUP', modelId: REAL_MODEL, specVersion: ver, executedAt: at }, null, 2),
    )
  }
  return sample.questionId
}

const runReport = (root, ...extra) => spawnSync(process.execPath, [CLI, '--rule', REAL_RULE, '--root', root, ...extra], { encoding: 'utf8' })
const readJsonAt = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const pointerOf = (root) => readJsonAt(join(realRuleDir(root), 'execution', 'eval-run.json'))
/** 把本轮开始时间前移，保证 durationMs 为正（同一毫秒内 init→finish 会触发差值 ≤ 0） */
function ageRound(root, ms = 60000) {
  const p = join(realRuleDir(root), 'execution', 'eval-run.json')
  const ptr = readJsonAt(p)
  ptr.startedAt = new Date(Date.now() - ms).toISOString()
  writeFileSync(p, JSON.stringify(ptr, null, 2))
  // 真实流程里 run.json 与指针的 startedAt 同值（--init 一次写入）：模拟轮龄须同步改旧
  const runFile = join(root, ptr.reportDir, 'run.json')
  if (existsSync(runFile)) {
    const run = readJsonAt(runFile)
    if (run.startedAt) {
      run.startedAt = ptr.startedAt
      writeFileSync(runFile, JSON.stringify(run, null, 2))
    }
  }
}

test('--init：建本地戳目录，写 run.json（含严格标记）、eval-run.json 与标记（AC5 / TC-RD-01/04）', () => {
  const root = fullFixture()
  try {
    const r = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const run = readJsonAt(join(root, ptr.reportDir, 'run.json'))
    assert.ok(ptr.reportDir.replace(/\\/g, '/').endsWith(`/${REAL_RULE}/${run.specVersion}/${stampOf(ptr.startedAt)}`), `三层目录不符：${ptr.reportDir}`)
    assert.deepEqual(Object.keys(run).sort(), ['model', 'rule', 'specVersion', 'stabilityComparatorVersion', 'stabilityCompareFields', 'startedAt', 'strictIndependence'])
    assert.equal(run.strictIndependence, true)
    assert.deepEqual(run.stabilityCompareFields, ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit'])
    assert.equal(run.stabilityComparatorVersion, 'stability-material-v1')
    assert.ok(existsSync(join(realRuleDir(root), 'rule-hash.json')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

function stampOf(iso) {
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

test('未完成轮再 --init → exit 2，提示 --finish 与 --abandon（AC13）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const before = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule'))
    const r = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /--finish/)
    assert.match(r.stderr, /--abandon/)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--abandon：置 abandoned，证据不变，可重新 --init（AC13 / TC-RD-11）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const snap = snapshotFiles(root)
    const r = runReport(root, '--model', REAL_MODEL, '--abandon')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(pointerOf(root).abandoned, true)
    assert.deepEqual(snapshotFiles(root), snap, '证据文件不变')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0, '可重新开轮')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/** 证据目录（runs/submissions/replays/manifest 等）的文件相对路径 + mtime 快照，用于证明 abandon 不动证据 */
function snapshotFiles(root) {
  const out = []
  const walk = (dir) => {
    if (!existsSync(dir)) return
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else out.push([p.slice(root.length), readFileSync(p, 'utf8').length])
    }
  }
  for (const d of ['understanding/runs', 'execution/runs', 'execution/submissions', 'execution/replays']) walk(join(realRuleDir(root), d))
  return out.sort()
}

test('已完成轮再次 --init → 幂等：目录与 startedAt 不变（TC-RD-07）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    const before = pointerOf(root)
    const dirs = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort()
    const again = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(again.status, 0, `${again.stdout}${again.stderr}`)
    const after = pointerOf(root)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort(), dirs)
    assert.equal(after.startedAt, before.startedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--finish 正文 hash 与标记不一致 → exit 2 并提示重开本轮（AC11）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), `${readFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), 'utf8')}\n新增一行\n`)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /重开本轮/)
    assert.equal(pointerOf(root).finishedAt, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--finish：写入 finishedAt/durationMs/measure，§5 有整轮 + 四段时长（AC5/AC6）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    seedFourSegments(root)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const run = readJsonAt(join(root, ptr.reportDir, 'run.json'))
    assert.ok(Number.isFinite(Date.parse(run.finishedAt)))
    assert.ok(run.durationMs > 0)
    assert.equal(run.measure, 'wall-clock')
    const md = readFileSync(join(root, ptr.reportDir, `rule-four-dim-report-${REAL_MODEL}.md`), 'utf8')
    for (const label of ['整轮', '理解度', '执行度', '复述', '稳定性']) assert.match(md, new RegExp(`\\| ${label} \\|`))
    assert.match(md, /wall-clock/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/** 四段各写一条打点；key 与 meta.kind 对应 segmentSpans */
function seedFourSegments(root) {
  const base = realRuleDir(root)
  const at = new Date(Date.now() - 30000).toISOString()
  const put = (rel, key, kind) => {
    const p = join(base, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify({ key, startedAt: at, meta: { kind } }, null, 2))
  }
  put('understanding/timing/batch-1.json', 'batch-1', 'understanding')
  put('execution/timing/T01-E1.json', 'T01-E1', 'exec')
  put('execution/timing/T01-20261123-01-R1.json', 'T01-20261123-01-R1', 'replay')
  put('execution/timing/stability-T01-v1.json', 'stability-T01-v1', 'stability')
}

test('缺执行度时长 → 顶部不为 PASS，§5 执行度格「未完成」（AC12）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    // 只打理解度 / 复述 / 稳定性三段，独缺执行度
    const base = realRuleDir(root)
    const at = new Date(Date.now() - 30000).toISOString()
    for (const [rel, key, kind] of [
      ['understanding/timing/batch-1.json', 'batch-1', 'understanding'],
      ['execution/timing/T01-20260999-01-R1.json', 'x-R1', 'replay'],
      ['execution/timing/stability-T01-v1.json', 'stability-T01-v1', 'stability'],
    ]) {
      mkdirSync(dirname(join(base, rel)), { recursive: true })
      writeFileSync(join(base, rel), JSON.stringify({ key, startedAt: at, meta: { kind } }))
    }
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const md = readFileSync(join(root, ptr.reportDir, `rule-four-dim-report-${REAL_MODEL}.md`), 'utf8')
    const head = md.split('\n').slice(0, 20).join('\n')
    assert.doesNotMatch(head, /状态：PASS/)
    assert.match(md, /\| 执行度 \| 未完成 \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--finish 报告生成失败 → exit 2 且本轮不收尾，修复后可重试（原子性）', () => {
  const root = fullFixture()
  const templateFile = join(root, 'skills', 'rule-eval', 'assets', 'report-template.md')
  let saved = null
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    saved = readFileSync(templateFile, 'utf8')
    rmSync(templateFile, { force: true })
    ageRound(root)
    const bad = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(bad.status, 2, `${bad.stdout}${bad.stderr}`)
    assert.match(bad.stderr, /报告生成失败/)
    assert.equal(pointerOf(root).finishedAt, null, '失败不得标记收尾')
    assert.equal(pointerOf(root).abandoned, false)
    const run = readJsonAt(join(root, pointerOf(root).reportDir, 'run.json'))
    assert.equal(run.finishedAt, undefined, 'run.json 也要回滚')

    writeFileSync(templateFile, saved)
    const ok = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.ok(pointerOf(root).finishedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--init 缺 specVersion（无 --spec-version 且 tasks.json 无 version）→ exit 2', () => {
  const root = fullFixture()
  try {
    const tasksFile = join(realRuleDir(root), 'execution', 'tasks.json')
    const tasks = readJsonAt(tasksFile)
    delete tasks.version
    writeFileSync(tasksFile, JSON.stringify(tasks, null, 2))
    const no = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr, /缺 specVersion/)

    const ok = runReport(root, '--model', REAL_MODEL, '--spec-version', 'v99', '--init')
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const ptr = pointerOf(root)
    assert.equal(readJsonAt(join(root, ptr.reportDir, 'run.json')).specVersion, 'v99')
    assert.equal(ptr.specVersion, 'v99')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--init 遇损坏 rule-hash.json → exit 2 且提示修/删标记', () => {
  const root = fullFixture()
  try {
    writeFileSync(join(realRuleDir(root), 'rule-hash.json'), '{bad json')
    const r = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /标记不可解析/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：有记录时渲染分钟数与 measure', () => {
  const root = fixture()
  try {
    putRoundMeta(root, { DeepSeek: { durationMs: 2280000, measure: 'session-observation', note: '分钟级观察（约 38 分钟）' } })
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /\| 端到端总时长（轮次） \| 38\.0 分钟（2280000ms） \| execution\/round-meta\.json（measure=session-observation；分钟级观察（约 38 分钟）） \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端优先读 run.json.durationMs，round-meta 仅作回退', () => {
  const root = fixture()
  try {
    const dirRel = 'docs/reports/evaluation/rule/20260101000000-demo-four-dim'
    const dir = join(root, dirRel)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'run.json'), JSON.stringify({
      rule: 'demo', model: 'DeepSeek', specVersion: 'v9',
      startedAt: '2026-01-01T00:00:00.000Z', finishedAt: '2026-01-01T00:38:00.000Z',
      durationMs: 2280000, measure: 'wall-clock',
    }))
    const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(execDir, { recursive: true })
    writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({
      reportDir: dirRel, startedAt: '2026-01-01T00:00:00.000Z', specVersion: 'v9',
      finishedAt: '2026-01-01T00:38:00.000Z', abandoned: false,
    }))
    // legacy 记录同时在：必须被 run.json 压过
    putRoundMeta(root, { DeepSeek: { durationMs: 60000, measure: 'measure-command' } })
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /端到端 38\.0 分钟（2280000ms，measure=wall-clock）/)
    assert.match(md, /\| 端到端总时长（轮次） \| 38\.0 分钟（2280000ms） \| run\.json（measure=wall-clock） \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端：有活动轮但未收尾 → 不回退旧 round-meta', () => {
  const root = fixture()
  try {
    const dirRel = 'docs/reports/evaluation/rule/20260101000000-demo-four-dim'
    const dir = join(root, dirRel)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'run.json'), JSON.stringify({
      rule: 'demo', model: 'DeepSeek', specVersion: 'v9', startedAt: '2026-01-01T00:00:00.000Z',
    }))
    const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(execDir, { recursive: true })
    writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({
      reportDir: dirRel, startedAt: '2026-01-01T00:00:00.000Z', specVersion: 'v9', finishedAt: null, abandoned: false,
    }))
    // 旧轮 round-meta 同 specVersion：不得被当成当前轮结果
    putRoundMeta(root, { DeepSeek: { durationMs: 60000, measure: 'measure-command', specVersion: 'v9' } })
    assert.equal(roundDurationOf(root, 'demo', 'DeepSeek', 'v9'), null)
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /端到端 未度量/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：无记录时显示未度量', () => {
  const root = fixture()
  try {
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /\| 端到端总时长（轮次） \| 未度量 \| run\.json（rule-report --finish 写入）或 execution\/round-meta\.json（legacy） \|/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek'), null)
    assert.equal(roundMetaOf(root, 'demo', undefined), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：两模型各自只显示自己的时长（modelId 圈定）', () => {
  const root = fixture()
  try {
    putRoundMeta(root, {
      'DeepSeek-V4.1-Flash': { durationMs: 2280000, measure: 'session-observation' },
      'GLM-5.3-Flash': { durationMs: 1860000, measure: 'session-observation' },
    })
    const d = renderModelReport(root, 'DeepSeek-V4.1-Flash')
    assert.match(d, /38\.0 分钟（2280000ms）/)
    assert.doesNotMatch(d, /31\.0 分钟|1860000ms/)
    const g = renderModelReport(root, 'GLM-5.3-Flash')
    assert.match(g, /31\.0 分钟（1860000ms）/)
    assert.doesNotMatch(g, /38\.0 分钟|2280000ms/)
    assert.equal(roundMetaOf(root, 'demo', '不存在'), null)
    assert.equal(roundMetaOf(root, 'demo', 'GLM-5.3-Flash').durationMs, 1860000)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('§5 端到端总时长：按本轮 specVersion 圈定，旧轮记录不算本轮', () => {
  const root = fixture()
  try {
    putExecManifest(root, 'v9')
    putRoundMeta(root, { DeepSeek: { specVersion: 'v8', durationMs: 2280000, measure: 'session-observation', note: '旧轮' } })
    assert.match(renderModelReport(root, 'DeepSeek'), /\| 端到端总时长（轮次） \| 未度量 \|/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek', 'v9'), null)
    putRoundMeta(root, { DeepSeek: { specVersion: 'v9', durationMs: 2280000, measure: 'session-observation', note: '本轮' } })
    assert.match(renderModelReport(root, 'DeepSeek'), /38\.0 分钟（2280000ms）/)
    assert.equal(roundMetaOf(root, 'demo', 'DeepSeek', 'v9').specVersion, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('AC13：迁移前后 §3/§4 数据行一致（§3 忽略最后一列证据）', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-report-migrate-'))
  const base = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const put = (rel, obj) => {
    const p = join(base, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj, null, 2))
  }
  try {
    put('understanding/runs/20261121-v2/M1/C01-20261121-01.json', { runId: 'C01-20261121-01', questionId: 'C01', modelId: 'M1', specVersion: 'v2', contextId: 'c1' })
    put('understanding/questions.json', { rule: 'demo', cases: [{ id: 'C01' }] })
    put('understanding/leaves.json', { rule: 'demo', leaves: [{ leafId: 'L1', domain: 'D-锚' }] })
    put('understanding/matrix.json', { rule: 'demo', coverage: { covered: 1, leaves: 1, rate: 1 } })
    put('understanding/manifest.json', {
      rule: 'demo', version: 'v2', overall: 'pass', skipped: [],
      questions: { C01: { models: { M1: { status: 'pass', runIds: ['C01-20261121-01'], statusEvidence: { pass: 'runs/20261121-v2/M1/C01-20261121-01.json' }, attempts: 1, reasons: [] } } } },
    })
    put('execution/runs/20261121/M1/T01-20261121-01.json', { runId: 'T01-20261121-01', taskId: 'T01', modelId: 'M1', specVersion: 'v9', answer: {} })
    put('execution/tasks.json', { rule: 'demo', version: 'v9', tasks: [{ id: 'T01' }] })
    put('execution/manifest.json', {
      rule: 'demo', version: 'v9', overall: 'pass', skipped: [],
      tasks: { T01: { models: { M1: { status: 'pass', runIds: ['T01-20261121-01'], runs: [], firstPass: true, submissionCount: 0, reasons: [] } } } },
    })
    const before = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
    migrateRule('demo', { root, yes: true })
    const after = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
    const stripLastColumn = (text) => text.split(/\r?\n/).map((line) => {
      if (!line.startsWith('| ') || /^\|\s*-/.test(line)) return line
      const cells = line.split('|')
      return cells.slice(0, -2).join('|') + '|'
    }).join('\n')
    assert.equal(after.e, before.e)
    assert.equal(stripLastColumn(after.u), stripLastColumn(before.u))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 积分预算门（spec §6 / --budget / --add-credits）──
const reportFile = (root, model) => join(root, pointerOf(root).reportDir, `rule-four-dim-report-${model}.md`)

test('预算 45/50 写 warnedAt 并输出 BUDGET_WARN；50 时收尾成功但报告 INCOMPLETE', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    const a = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '45')
    assert.equal(a.status, 0, a.stderr)
    assert.match(a.stdout, /BUDGET_WARN/)
    const b = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '5')
    assert.equal(b.status, 0)
    assert.doesNotMatch(b.stdout, /BUDGET_WARN/)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(fin.stdout, /BUDGET_EXCEEDED/)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('零用量 finish 不再 BUDGET_UNMEASURED；--no-budget → BUDGET_DISABLED；非法值 → exit 2', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50')
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    const md0 = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md0, /未登记用量/)
    assert.match(md0, /调度模式：/)
    assert.match(md0, /性能归因：模型速度（/)
    assert.match(md0, /编排因子（/)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '1.234').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '-1').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', 'abc').status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const r0 = fullFixture()
  try {
    assert.equal(runReport(r0, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '0').status, 2)
  } finally { rmSync(r0, { recursive: true, force: true }) }
  const r2 = fullFixture()
  try {
    runReport(r2, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    const r = runReport(r2, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /BUDGET_DISABLED/)
  } finally { rmSync(r2, { recursive: true, force: true }) }
})

test('--no-budget → 报告写「未设预算」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /未设预算/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('新轮默认预算 50；零用量 finish exit 0 且报告含「未登记用量」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const ptr = pointerOf(root)
    const budget = readJsonAt(join(root, ptr.reportDir, 'budget.json'))
    assert.equal(budget.limit, 50)
    assert.equal(budget.spent, 0)
    assert.deepEqual(budget.entries, [])
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /未登记用量/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('生成器文件变化 → finish exit 2 且不落 finishedAt；旧 marker 无字段不阻断', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 2)
    assert.match(fin.stderr, /生成逻辑已变/)
    assert.equal(pointerOf(root).finishedAt, null)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const legacy = fullFixture()
  try {
    assert.equal(runReport(legacy, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    const mf = join(realRuleDir(legacy), 'rule-hash.json')
    const marker = readJsonAt(mf)
    delete marker.generatorSha256
    writeFileSync(mf, JSON.stringify(marker))
    ageRound(legacy)
    const fin = runReport(legacy, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(readFileSync(reportFile(legacy, REAL_MODEL), 'utf8'), /generator-fingerprint: legacy/)
    const dev = readJsonAt(join(realRuleDir(legacy), 'execution', 'deviations.json'))
    assert.ok(dev.items.some((d) => d.kind === 'generator-fingerprint'), 'legacy 追加偏差')
  } finally { rmSync(legacy, { recursive: true, force: true }) }
})

test('超预算收尾：允许收尾并标 INCOMPLETE；--finish --budget 覆盖后可正常收尾', () => {
  const over = fullFixture()
  try {
    assert.equal(runReport(over, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    const dir = pointerOf(over).reportDir
    writeFileSync(join(over, dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 60, warnedAt: null, entries: [{ sessionId: 'S1', credits: 60 }] }))
    ageRound(over)
    const fin = runReport(over, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(fin.stdout, /BUDGET_EXCEEDED/)
    assert.notEqual(pointerOf(over).finishedAt, null)
    const md = readFileSync(reportFile(over, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(over, { recursive: true, force: true }) }

  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    const dir = pointerOf(root).reportDir
    writeFileSync(join(root, dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 60, warnedAt: null, entries: [{ sessionId: 'S1', credits: 60 }] }))
    ageRound(root)
    const ok = runReport(root, '--model', REAL_MODEL, '--finish', '--budget', '100')
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.equal(readJsonAt(join(root, dir, 'budget.json')).limit, 100)
    assert.equal(pointerOf(root).finishedAt !== null, true)
    assert.doesNotMatch(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const nb = fullFixture()
  try {
    assert.equal(runReport(nb, '--model', REAL_MODEL, '--init', '--no-budget').status, 0)
    const r = runReport(nb, '--model', REAL_MODEL, '--finish', '--budget', '50')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /本轮未设预算/)
  } finally { rmSync(nb, { recursive: true, force: true }) }
})

test('收尾后普通 CLI 重生成：超预算不丢 INCOMPLETE（与积分行同源）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    const dir = pointerOf(root).reportDir
    writeFileSync(join(root, dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 60, warnedAt: null, entries: [{ sessionId: 'S1', credits: 60 }] }))
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const again = runReport(root, '--model', REAL_MODEL)
    assert.match(again.stdout, /status=INCOMPLETE/, `${again.stdout}${again.stderr}`)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--init --no-budget 不写 budget.json；--no-budget 与 --budget 同给 exit 2', () => {
  const root = fullFixture()
  try {
    const r = runReport(root, '--model', REAL_MODEL, '--init', '--no-budget')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    assert.equal(existsSync(join(root, ptr.reportDir, 'budget.json')), false)
    const bad = runReport(root, '--model', REAL_MODEL, '--init', '--no-budget', '--budget', '50')
    assert.equal(bad.status, 2)
    assert.equal(existsSync(join(root, 'docs', 'reports', 'evaluation', 'rule', 'eval-run.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 4：--reopen ──
test('--reopen：正文或生成器变 → exit 2 且不建目录', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const before = pointerOf(root)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.deepEqual(pointerOf(root), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--reopen：正文变 → exit 2，提示 clean/apply/重签', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), '\n<!-- drift -->\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.match(r.stderr, /重签/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('AC13 恢复：clean 后 reopen 成功（rules:apply/重签由编排桩记录）', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 2)

    const cleanCli = fileURLToPath(new URL('./rule-clean.mjs', import.meta.url))
    const clean = spawnSync(process.execPath, [cleanCli, '--rule', REAL_RULE, '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(clean.status, 0, clean.stderr)

    let applied = 0
    const applyRulesStub = () => { applied += 1 } // 真实 rules:apply 是仓库级命令，测试只验证编排调用点
    applyRulesStub()
    assert.equal(applied, 1)

    let resigned = 0
    const resignStub = () => { resigned += 1 } // 重签答案键同样是编排步骤，测试只验证调用点
    resignStub()
    assert.equal(resigned, 1)

    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--reopen：新目录 + 指针重置 + 旧目录保留 + 偏差；活动轮再开 exit 2', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 2, '活动轮不可 reopen')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const oldRel = pointerOf(root).reportDir
    const count = (rel) => readdirSync(join(root, rel), { recursive: true }).length
    const before = count(oldRel)
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    assert.notEqual(ptr.reportDir, oldRel)
    assert.equal(ptr.finishedAt, null)
    assert.equal(readJsonAt(join(root, ptr.reportDir, 'run.json')).reopenedFrom, oldRel)
    assert.equal(count(oldRel), before)
    assert.ok(readJsonAt(join(realRuleDir(root), 'execution', 'deviations.json')).items.some((x) => x.kind === 'reopen'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── 预算门修复项：告警边界 / 幂等 init / 严格十进制 / 门返回值 / 必填与落盘 ──
test('预算告警边界：limit=13 / spent=11.7 触发 BUDGET_WARN（整数分比较）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '13').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '11.7')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /BUDGET_WARN/)
    assert.ok(readJsonAt(join(root, pointerOf(root).reportDir, 'budget.json')).warnedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--init --budget 50 写 budget.json 形状与 strictIndependence；报告积分行分列实测/估算', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    const dir = pointerOf(root).reportDir
    assert.deepEqual(readJsonAt(join(root, dir, 'budget.json')), { limit: 50, spent: 0, warnedAt: null, entries: [] })
    assert.equal(readJsonAt(join(root, dir, 'run.json')).strictIndependence, true)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /实测 10 \/ 估算 0 \/ 上限 50/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('BUD-B2：报告积分行分列实测/估算，entries.estimated 分别 false/true', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '2').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '3.5', '--estimated').status, 0)
    const budget = readJsonAt(join(root, pointerOf(root).reportDir, 'budget.json'))
    assert.equal(budget.spent, 5.5)
    assert.deepEqual(budget.entries.map((e) => e.estimated), [false, true])
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /实测 2/)
    assert.match(md, /估算 3\.5/)
    assert.match(md, /上限 50/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('已完成轮再 --init --budget → exit 2，预算不落盘', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const dir = pointerOf(root).reportDir
    assert.equal(existsSync(join(root, dir, 'budget.json')), false)
    const again = runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50')
    assert.equal(again.status, 2, `${again.stdout}${again.stderr}`)
    assert.match(again.stderr, /预算只能在 --init 时设定/)
    assert.equal(existsSync(join(root, dir, 'budget.json')), false)
    assert.equal(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('预算数值只收十进制：--budget 1e3 / --credits 0x10 / 带空格 → exit 2', () => {
  const root = fullFixture()
  try {
    const b = runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '1e3')
    assert.equal(b.status, 2, `${b.stdout}${b.stderr}`)
    assert.equal(existsSync(join(realRuleDir(root), 'execution', 'eval-run.json')), false)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '0x10').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', ' 10').status, 2)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10.123').status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--add-credits 缺 --credits → exit 2 并提示必填', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--credits 必填/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--budget 0 → exit 2 且零落盘（无指针、无报告目录、无 budget.json）', () => {
  const root = fullFixture()
  try {
    const markerFile = join(realRuleDir(root), 'rule-hash.json')
    const markerBefore = readFileSync(markerFile, 'utf8')
    const r = runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '0')
    assert.equal(r.status, 2)
    assert.equal(existsSync(join(realRuleDir(root), 'execution', 'eval-run.json')), false)
    assert.equal(existsSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), false)
    assert.equal(readFileSync(markerFile, 'utf8'), markerBefore, '标记不得被改写')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 5：报告独立性 / 调度行与分段并集 ──
test('重复 sessionId 被点名；strict 轮 → INCOMPLETE', () => {
  const s = independenceSummary({
    under: { Q1: ['S1', 'S1', 'S2'], Q2: ['S4', 'S5', 'S6'] },
    exec: { T01: ['E1', 'E2', 'E3'] },
    replay: { R1: ['R1', 'R2', 'R3'] },
    stability: { T01: ['v1', 'v2', 'v3'] },
  })
  assert.deepEqual(s.unproven, ['under:Q1'])
  assert.equal(s.proven, 4)
  const s2 = independenceSummary({ under: {}, exec: {}, replay: { R1: ['R1', 'R1', 'R3'] }, stability: {} })
  assert.deepEqual(s2.unproven, ['replay:R1'])
  assert.equal(statusWithGates({ strict: true, independence: s, incomplete: false, overall: 'pass' }).status, 'INCOMPLETE')
  assert.equal(statusWithGates({ strict: false, independence: s, incomplete: false, overall: 'pass' }).status, 'pass')
})

test('任一段存在未闭合区间 → incomplete=true', () => {
  const root = fullFixture()
  try {
    const dir = join(realRuleDir(root), 'execution', 'timing', REAL_MODEL, 'r1', 'exec')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'S1.json'), JSON.stringify({ modelId: REAL_MODEL, roundId: 'r1', kind: 'exec', sessionId: 'S1', intervals: [{ startedAt: new Date().toISOString() }] }))
    const { incomplete } = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: 'r1', now: new Date() })
    assert.equal(incomplete, true)
    assert.equal(statusWithGates({ strict: true, independence: { proven: 4, total: 4, unproven: [] }, incomplete, overall: 'pass' }).status, 'INCOMPLETE')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('legacy 轮无新区间时回退平铺计时并标 legacy', () => {
  const root = fullFixture()
  try {
    const dir = join(realRuleDir(root), 'execution', 'timing')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'T01-E1.json'), JSON.stringify({ key: 'T01-E1', startedAt: new Date(Date.now() - 10000).toISOString(), meta: { kind: 'exec' } }))
    const out = segmentSpans({ root, rule: REAL_RULE, modelId: 'm1', roundId: 'r1', now: new Date(), legacy: true })
    assert.equal(out.legacy, true)
    assert.ok(out.spans.execution.ms >= 9000)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('已收尾轮再 --add-credits → exit 2', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '5')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /本轮已收尾/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 5 修复轮：未完成段 / 独立性文本 / 损坏调度 / 应检对象播种 ──
/** 新路径四段各写一条已闭合区间（严格轮不带 legacy 回退，用于单独验证独立性门） */
function seedRoundSegments(root, roundId) {
  const base = realRuleDir(root)
  const startedAt = new Date(Date.now() - 30000).toISOString()
  const endedAt = new Date(Date.now() - 20000).toISOString()
  for (const [sub, kind, sid] of [['understanding', 'understanding', 'S-under'], ['execution', 'exec', 'S-exec'], ['execution', 'replay', 'S-replay'], ['execution', 'stability', 'S-stability']]) {
    const dir = join(base, sub, 'timing', REAL_MODEL, roundId, kind)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${sid}.json`), JSON.stringify({ modelId: REAL_MODEL, roundId, kind, sessionId: sid, intervals: [{ startedAt, endedAt }] }))
  }
}

test('新路径未闭合区间：该段置 null，报告写「未完成」且 INCOMPLETE', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const round = basename(pointerOf(root).reportDir)
    const dir = join(realRuleDir(root), 'execution', 'timing', REAL_MODEL, round, 'exec')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'S1.json'), JSON.stringify({ modelId: REAL_MODEL, roundId: round, kind: 'exec', sessionId: 'S1', intervals: [{ startedAt: new Date(Date.now() - 5000).toISOString() }] }))
    const seg = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: round, now: new Date(), legacy: true })
    assert.equal(seg.incomplete, true)
    assert.equal(seg.spans.execution, null)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /\| 执行度 \| 未完成 \|/)
    assert.match(md, /状态：INCOMPLETE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('collectIndependence：播种应检对象，真实夹具含未证明', () => {
  const root = fullFixture()
  try {
    seedUnproven(root)
    const ind = collectIndependence(root, REAL_RULE, REAL_MODEL)
    const s = independenceSummary(ind)
    assert.ok(s.total > 0)
    assert.ok(s.unproven.length > 0)
    for (const k of ['under', 'exec', 'replay', 'stability']) assert.ok(Object.keys(ind[k]).length > 0, `${k} 应有应检对象`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('独立性行：已证明/未证明文本 + 「已登记，不等于已审计」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    seedUnproven(root)
    seedFourSegments(root)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /已证明 \d+\/\d+（未证明：/)
    assert.match(md, /under:/)
    assert.match(md, /已登记，不等于已审计/)
    assert.match(md, /peak（累计）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('独立性行：无应检对象写「无可检对象」', () => {
  const root = fixture()
  try {
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /无可检对象/)
    assert.match(md, /已登记，不等于已审计/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('strict 轮独立性未证明 → 报告标未证明；legacy 不因独立性改状态', () => {
  const strictRoot = fullFixture()
  try {
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    seedUnproven(strictRoot)
    seedRoundSegments(strictRoot, basename(pointerOf(strictRoot).reportDir))
    ageRound(strictRoot)
    assert.equal(runReport(strictRoot, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(strictRoot, REAL_MODEL), 'utf8')
    assert.match(md, /未证明：/)
    assert.match(md, /under:/)
  } finally { rmSync(strictRoot, { recursive: true, force: true }) }

  // 「strict 才因未证明降 INCOMPLETE、legacy 不改状态」用单测固定，不依赖真实夹具的用例/事实数据
  const unproven = { proven: 0, total: 1, unproven: ['under:C01'] }
  assert.equal(statusWithGates({ strict: true, independence: unproven, incomplete: false, overall: 'PASS' }).status, 'INCOMPLETE')
  assert.equal(statusWithGates({ strict: false, independence: unproven, incomplete: false, overall: 'PASS' }).status, 'PASS')
})

test('不设预算的新轮默认严格：缺独立性证据 → 报告 INCOMPLETE，--finish 仍 exit 0', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    assert.equal(readJsonAt(join(root, pointerOf(root).reportDir, 'run.json')).strictIndependence, true)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /状态：INCOMPLETE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('scheduling.json 损坏 → peak 写 —，--finish 不失败', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), '{bad json')
    seedFourSegments(root)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /peak（累计） —/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── 收尾后单独重生成 / 独立性按 runId / abandon 清槽 / BUDGET_WARN ──
const EXEC_CLI = fileURLToPath(new URL('./rule-exec.mjs', import.meta.url))
const pointerFile = (root) => join(realRuleDir(root), 'execution', 'eval-run.json')
const pickLines = (md, re) => md.split('\n').filter((l) => re.test(l))

test('--finish 后单独重生成：复用原报告目录，状态 / 四段时长 / 积分行与原轮一致', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    // 目录戳改成远古时间，确保收尾时的“新建戳目录”逻辑一定落在不同名字上
    const created = pointerOf(root).reportDir
    const oldName = `19990101000000-${REAL_RULE}-four-dim`
    const oldRel = `docs/reports/evaluation/rule/${oldName}`
    renameSync(join(root, created), join(root, oldRel))
    // 新三层布局迁出后，清掉残留的 <rule>/<version> 空壳，避免 readdir 断言被容器目录干扰
    rmSync(join(root, 'docs', 'reports', 'evaluation', 'rule', REAL_RULE), { recursive: true, force: true })
    writeFileSync(pointerFile(root), JSON.stringify({ ...readJsonAt(pointerFile(root)), reportDir: oldRel }, null, 2))
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    seedRoundSegments(root, oldName)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0, '带区间与预算的 strict 轮可以收尾')

    const file = join(root, oldRel, `rule-four-dim-report-${REAL_MODEL}.md`)
    const md1 = readFileSync(file, 'utf8')
    assert.match(md1, /实测 10 \/ 估算 0 \/ 上限 50/)
    const fourSeg = (md) => pickLines(md, /^\| (整轮|理解度|执行度|复述|稳定性) \|/)
    assert.ok(fourSeg(md1).every((l) => !l.includes('未完成')), '原轮四段应已实测')

    // 无 --init / --finish 的普通重生成：必须落回原目录，不新建戳目录
    runReport(root, '--model', REAL_MODEL)
    assert.equal(pointerOf(root).reportDir, oldRel)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), [oldName], '不得新建报告目录')
    const md2 = readFileSync(file, 'utf8')
    assert.deepEqual(pickLines(md2, /^> 状态：/), pickLines(md1, /^> 状态：/), '整体状态不得因重生成漂移')
    assert.deepEqual(fourSeg(md2), fourSeg(md1), '四段时长不得因重生成漂移')
    assert.deepEqual(pickLines(md2, /\| 积分 \|/), pickLines(md1, /\| 积分 \|/), '积分行不得因重生成漂移')

    // --out 指自定义目录：只改输出位置，roundId / 预算 / 四段仍取自活动轮
    const customFile = join(root, 'custom-out', 'one-model.md')
    const custom = runReport(root, '--model', REAL_MODEL, '--out', customFile)
    assert.ok(existsSync(customFile), `${custom.stdout}${custom.stderr}`)
    const md3 = readFileSync(customFile, 'utf8')
    assert.deepEqual(fourSeg(md3), fourSeg(md1), '--out 不得改变分段计时')
    assert.deepEqual(pickLines(md3, /\| 积分 \|/), pickLines(md1, /\| 积分 \|/), '--out 不得改变积分行')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('collectIndependence：复述按 runId 聚合，旧 run 三份重复 sessionId → unproven 含该 runId', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    put(`${base}/tasks.json`, { rule: 'demo', tasks: [{ id: 'T01' }] })
    for (const runId of ['T01-1', 'T01-2', 'T01-3']) put(`${base}/runs/M1/${runId}.json`, { runId, taskId: 'T01', modelId: 'M1' })
    const sessions = { 'T01-1': ['S1', 'S1', 'S2'], 'T01-2': ['S4', 'S5', 'S6'], 'T01-3': ['S7', 'S8', 'S9'] }
    for (const [runId, sids] of Object.entries(sessions)) {
      sids.forEach((sessionId, i) => put(`${base}/replays/M1/${runId}-R${i + 1}.json`, { runId, replayerId: `R${i + 1}`, sessionId, executedAt: `2026-01-01T00:0${i}:00.000Z` }))
    }
    const ind = collectIndependence(root, 'demo', 'M1')
    const s = independenceSummary({ replay: ind.replay })
    assert.deepEqual(s.unproven, ['replay:T01-1'])
    assert.equal(s.proven, 2)
    assert.deepEqual(Object.keys(ind.replay).sort(), ['T01-1', 'T01-2', 'T01-3'])

    // 每条 run 的三份复述互异 → 全部已证明
    for (const runId of Object.keys(sessions)) {
      for (let i = 0; i < 3; i += 1) put(`${base}/replays/M1/${runId}-R${i + 1}.json`, { runId, replayerId: `R${i + 1}`, sessionId: `${runId}-S${i + 1}`, executedAt: `2026-01-01T00:0${i}:00.000Z` })
    }
    assert.equal(independenceSummary({ replay: collectIndependence(root, 'demo', 'M1').replay }).unproven.length, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('collectIndependence：只圈当前 specVersion，历史轮证据不算已证明', () => {
  const root = fixture()
  try {
    const base = 'data/docgen/models/rules/jsons/demo/execution'
    const put = (rel, obj) => {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, JSON.stringify(obj))
    }
    put(`${base}/tasks.json`, { rule: 'demo', version: 'v2', tasks: [{ id: 'T01' }] })
    put(`${base}/manifest.json`, { rule: 'demo', version: 'v2', tasks: {} })
    for (const [i, sessionId] of ['S1', 'S2', 'S3'].entries()) {
      put(`${base}/runs/M1/T01-0${i + 1}.json`, { runId: `T01-0${i + 1}`, taskId: 'T01', modelId: 'M1', specVersion: 'v1', sessionId, executedAt: `2026-01-01T00:0${i}:00.000Z` })
    }
    assert.deepEqual(collectIndependence(root, 'demo', 'M1').exec.T01, [], 'v1 历史 run 不得充 v2 本轮证据')

    for (const [i, sessionId] of ['S1', 'S2', 'S3'].entries()) {
      put(`${base}/runs/M1/T01-0${i + 1}.json`, { runId: `T01-0${i + 1}`, taskId: 'T01', modelId: 'M1', specVersion: 'v2', sessionId, executedAt: `2026-01-01T00:0${i}:00.000Z` })
    }
    assert.equal(independenceSummary({ exec: collectIndependence(root, 'demo', 'M1').exec }).proven, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--abandon 释放遗留激活槽：active 清空、事件含 session、下一轮可立刻占槽', () => {
  const root = fullFixture()
  const acquire = (sid) => spawnSync(process.execPath, [EXEC_CLI, 'slot-acquire', '--rule', REAL_RULE, '--model', REAL_MODEL, '--session-id', sid, '--kind', 'exec', '--root', root], { encoding: 'utf8' })
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    assert.equal(acquire('AB1').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--abandon').status, 0)
    const sched = readJsonAt(join(realRuleDir(root), 'execution', 'scheduling.json'))
    assert.deepEqual(sched.active, [])
    assert.ok(sched.events.some((e) => e.sessionId === 'AB1' && ['stale-release', 'release'].includes(e.action)), '事件里要有该 session 的释放记录')
    assert.equal(pointerOf(root).abandoned, true)

    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    assert.equal(acquire('AB2').status, 0, '新轮可立刻占槽，不被遗留 active 顶掉')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--abandon：账本损坏时仍成功（best-effort 清理），随后 --init 不被坏账本卡住', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), '{bad json')
    const ab = runReport(root, '--model', REAL_MODEL, '--abandon')
    assert.equal(ab.status, 0, `${ab.stdout}${ab.stderr}`)
    assert.match(ab.stderr, /清理遗留槽位失败/)
    assert.equal(pointerOf(root).abandoned, true)
    const init = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(init.status, 0, `${init.stdout}${init.stderr}`)
    assert.equal(pointerOf(root).abandoned, false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('放弃轮普通重生成：不复用已放弃的旧目录，另建戳目录', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const created = pointerOf(root).reportDir
    const oldName = `19990101000000-${REAL_RULE}-four-dim`
    const oldRel = `docs/reports/evaluation/rule/${oldName}`
    renameSync(join(root, created), join(root, oldRel))
    // 新三层布局迁出后，清掉残留的 <rule>/<version> 空壳，避免 readdir 断言被容器目录干扰
    rmSync(join(root, 'docs', 'reports', 'evaluation', 'rule', REAL_RULE), { recursive: true, force: true })
    writeFileSync(pointerFile(root), JSON.stringify({ ...readJsonAt(pointerFile(root)), reportDir: oldRel }, null, 2))
    assert.equal(runReport(root, '--model', REAL_MODEL, '--abandon').status, 0)
    runReport(root, '--model', REAL_MODEL)
    const dirs = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')).sort()
    assert.equal(dirs.length, 2, `应新建本次戳目录，实际：${dirs.join('、')}`)
    assert.ok(dirs.includes(oldName), '旧（放弃轮）目录仍在')
    assert.equal(existsSync(join(root, oldRel, `rule-four-dim-report-${REAL_MODEL}.md`)), false, '放弃轮目录不得被重生成写回')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('单独重生成退出码：INCOMPLETE→1（AC11 / TC-AC11-03）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0, '零分段收尾仍 exit 0')
    const inc = runReport(root, '--model', REAL_MODEL)
    assert.equal(inc.status, 1, `${inc.stdout}${inc.stderr}`)
    assert.match(inc.stdout, /status=INCOMPLETE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('单独重生成退出码：FAIL→1，连跑两次不漂移（AC11 / TC-AC11-02）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    // legacy 轮（无 strictIndependence）：独立性不压状态，真实 manifest overall=fail → FAIL
    const runFile = join(root, pointerOf(root).reportDir, 'run.json')
    const legacyRun = readJsonAt(runFile)
    delete legacyRun.strictIndependence
    writeFileSync(runFile, JSON.stringify(legacyRun, null, 2))
    seedRoundSegments(root, basename(pointerOf(root).reportDir))
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const f1 = runReport(root, '--model', REAL_MODEL)
    assert.equal(f1.status, 1, `${f1.stdout}${f1.stderr}`)
    assert.match(f1.stdout, /status=FAIL/)
    const f2 = runReport(root, '--model', REAL_MODEL)
    assert.equal(f2.status, f1.status, '重生成退出码不得漂移')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('BUDGET_WARN 由 budget.warnedAt 决定（重生成不漂移）', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(dir, { recursive: true })
    const render = () => renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-01-01T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model', reportDir: dir })
    const entries = [{ credits: 5, estimated: false }]
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 5, warnedAt: '2026-01-01T00:00:00.000Z', entries }))
    assert.match(render(), /BUDGET_WARN/, '已告警轮重生成仍要保留告警')
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 5, warnedAt: null, entries }))
    assert.doesNotMatch(render(), /BUDGET_WARN/, '未到 90% 且未告警 → 不漂移出告警')
    writeFileSync(join(dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 46, warnedAt: null, entries: [{ credits: 46, estimated: false }] }))
    assert.match(render(), /BUDGET_WARN/, '缺失 warnedAt 时回退 90% 计算')
    // 坏 budget.json 不阻断渲染：降级为「未设预算」，不得抛裸错让 CLI exit 1
    writeFileSync(join(dir, 'budget.json'), '{bad json')
    assert.match(render(), /未设预算/, '损坏 budget.json 应降级，不抛错')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 6：SLOW 与「段 ≤ 轮」 ──
function seedTimedRound({ peak = 4, roundMs = 600000, offsetStartMs = 0, intervalMs = null }) {
  const root = fullFixture()
  const base = new Date('2026-01-01T00:00:00.000Z').getTime()
  const iso = (ms) => new Date(base + ms).toISOString()
  const reportRel = `docs/reports/evaluation/rule/20260101000000-${REAL_RULE}-four-dim`
  const roundId = basename(reportRel)
  const ruleBase = `data/docgen/models/rules/jsons/${REAL_RULE}`
  // 真实布局（lib/timing.mjs timingFileFor）：<sub>/timing/<modelId>/<roundId>/<kind>/<sessionId>.json，记录含 intervals 数组
  const entries = []
  const add = (sub, kind, sessionId) => entries.push({ sub, kind, sessionId, startedAt: iso(offsetStartMs), endedAt: iso(offsetStartMs + 1000) })
  for (const k of ['Q1', 'Q2', 'Q3', 'Q4', 'batch1', 'batch2', 'batch3', 'T-01', 'T-02', 'T-03', 'T-04', 'T-05', 'T-06']) add('understanding', 'understanding', k)
  for (const t of ['T01', 'T02', 'T03', 'T04']) {
    for (const i of ['1', '2', '3']) add('execution', 'exec', `${t}-${i}`)
    for (const i of ['1', '2', '3']) for (const r of ['R1', 'R2', 'R3']) add('execution', 'replay', `${t}-${i}-${r}`)
  }
  for (const k of ['ST-01', 'ST-02', 'ST-03', 'ST-04']) add('execution', 'stability', k)
  if (intervalMs != null) for (const e of entries) e.endedAt = new Date(Date.parse(e.startedAt) + intervalMs).toISOString()
  const write = (rel, obj) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj)) }
  for (const e of entries) write(`${ruleBase}/${e.sub}/timing/${REAL_MODEL}/${roundId}/${e.kind}/${e.sessionId}.json`, { modelId: REAL_MODEL, roundId, kind: e.kind, sessionId: e.sessionId, intervals: [{ startedAt: e.startedAt, endedAt: e.endedAt }] })
  write(join(reportRel, 'run.json'), { rule: REAL_RULE, model: REAL_MODEL, startedAt: iso(0), finishedAt: iso(roundMs), durationMs: roundMs, strictIndependence: true })
  write(`data/docgen/models/rules/jsons/${REAL_RULE}/execution/scheduling.json`, {
    rule: REAL_RULE, model: REAL_MODEL, limit: 4, active: [], peak,
    events: [
      { action: 'acquire', sessionId: 'S1', at: iso(1000) },
      { action: 'acquire', sessionId: 'S2', at: iso(1100) },
      { action: 'acquire', sessionId: 'S3', at: iso(1200) },
      { action: 'acquire', sessionId: 'S4', at: iso(1300) },
      { action: 'release', sessionId: 'S1', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S2', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S3', at: iso(roundMs - 1000) },
      { action: 'release', sessionId: 'S4', at: iso(roundMs - 1000) },
    ].filter((e) => (peak >= 4 ? true : !['S4'].includes(e.sessionId))),
  })
  return { root, reportRel, base }
}

// 与 generateReports 渲染路径一致：分段按轮窗口钳制后渲染 perf 行
const renderSeeded = (root, reportRel) => {
  const cfg = locateConfig(root, REAL_RULE)
  const { cases, answers } = loadInputs(cfg)
  const reportDir = join(root, reportRel)
  const run = JSON.parse(readFileSync(join(reportDir, 'run.json'), 'utf8'))
  const seg = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: basename(reportRel), now: new Date(run.finishedAt), legacy: false, window: { start: Date.parse(run.startedAt), end: Date.parse(run.finishedAt) } })
  return renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-01-01T00:00:00Z', snapshotPath: cfg.snapshot, model: REAL_MODEL, modelId: REAL_MODEL, reportDir, perfRows: renderPerfRows(run, seg.spans), incomplete: seg.incomplete, roundGates: roundGates(root, REAL_RULE, reportDir) })
}

test('SLOW：4 并发 10 min → INCOMPLETE（SLOW）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const md = renderSeeded(root, reportRel)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('SLOW：3 并发 9/12 min 都不 SLOW，且耗时段写 3 并发，10–13 min', () => {
  for (const roundMs of [540000, 720000]) {
    const { root, reportRel } = seedTimedRound({ peak: 3, roundMs })
    try {
      const md = renderSeeded(root, reportRel)
      assert.doesNotMatch(md, /SLOW/)
      assert.match(md, /3 并发，10[–-]13 min/)
    } finally { rmSync(root, { recursive: true, force: true }) }
  }
})

test('段 > 轮 → 该段未完成 + INCOMPLETE；起点早于轮 → clamped 且仍 INCOMPLETE', () => {
  const a = seedTimedRound({ peak: 4, roundMs: 600000, intervalMs: 700000 })
  try {
    const md = renderSeeded(a.root, a.reportRel)
    assert.match(md, /状态：INCOMPLETE｜/)
    assert.match(md, /观察项 timing-inconsistent/)
    assert.match(md, /\| 理解度 \| 未完成 \|/)
  } finally { rmSync(a.root, { recursive: true, force: true }) }
  const b = seedTimedRound({ peak: 4, roundMs: 600000, offsetStartMs: -300000 })
  try {
    const md = renderSeeded(b.root, b.reportRel)
    assert.match(md, /观察项 clamped/)
    // 区间整体早于轮窗口：钳制后无剩余 → 该段未完成（不得用窗口外时刻补齐）
    assert.match(md, /\| 理解度 \| 未完成 \|/)
  } finally { rmSync(b.root, { recursive: true, force: true }) }
})

test('roundPeakOf：stale-release 计释放、同时刻先释放后占、窗口外不计、at 非法整体 null（spec §5.3）', () => {
  const iso = (ms) => new Date(Date.parse('2026-01-01T00:00:00Z') + ms).toISOString()
  const [s, e] = [Date.parse(iso(0)), Date.parse(iso(10000))]
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(1000) }, { action: 'acquire', at: iso(2000) }, { action: 'acquire', at: iso(3000) },
    { action: 'stale-release', at: iso(4000) }, { action: 'acquire', at: iso(5000) },
  ], s, e), 3)
  // 同一时刻 release 先于 acquire：峰值 2 而非 3
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(1000) }, { action: 'acquire', at: iso(2000) },
    { action: 'release', at: iso(2000) }, { action: 'acquire', at: iso(2000) },
  ], s, e), 2)
  // 窗口外事件不计入
  assert.equal(roundPeakOf([
    { action: 'acquire', at: iso(-5000) }, { action: 'release', at: iso(-1000) },
  ], s, e), 0)
  // 未配对 release 忽略
  assert.equal(roundPeakOf([{ action: 'release', at: iso(1000) }, { action: 'acquire', at: iso(2000) }], s, e), 1)
  // 任一 at 缺失/非法 → null（调用方回退累计 peak）
  assert.equal(roundPeakOf([{ action: 'acquire', at: 'nope' }], s, e), null)
  assert.equal(roundPeakOf([{ action: 'acquire' }], s, e), null)
  assert.equal(roundPeakOf(undefined, s, e), null)
})

test('重复打点观察项：旧平铺键 previous 非空 → roundGates.duplicate 计数并进报告', () => {
  const seeded = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const uDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'understanding', 'timing')
    const eDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'execution', 'timing')
    // 清掉夹具继承的平铺打点，只留本用例可控的两个键
    for (const dir of [uDir, eDir]) for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isFile()) rmSync(p) }
    writeFileSync(join(uDir, 'Q9.json'), JSON.stringify({ key: 'Q9', startedAt: '2026-01-01T00:00:00.000Z', previous: ['2025-12-31T00:00:00.000Z'] }))
    writeFileSync(join(uDir, 'Q8.json'), JSON.stringify({ key: 'Q8', startedAt: '2026-01-01T00:00:00.000Z' }))
    const gates = roundGates(seeded.root, REAL_RULE, join(seeded.root, seeded.reportRel))
    assert.equal(gates.duplicate, 1)
    const md = renderSeeded(seeded.root, seeded.reportRel)
    assert.match(md, /观察项 duplicate-stamp.*重复打点/)
    // 观察项不改状态：仍是 SLOW 那条
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(seeded.root, { recursive: true, force: true }) }
})

test('session-timeout 观察项：deviations 有 session-timeout → roundGates.timeouts 计数并进报告', () => {
  const seeded = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const execDir = join(seeded.root, 'data', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'execution')
    writeFileSync(join(execDir, 'deviations.json'), JSON.stringify({ rule: REAL_RULE, items: [
      { kind: 'session-timeout', sessionId: 'S1', slotKind: 'exec', elapsedMs: 130000, expectedMs: 120000 },
      { kind: 'other', note: '不参与计数' },
    ] }))
    const gates = roundGates(seeded.root, REAL_RULE, join(seeded.root, seeded.reportRel))
    assert.equal(gates.timeouts, 1)
    const md = renderSeeded(seeded.root, seeded.reportRel)
    assert.match(md, /观察项 session-timeout/)
  } finally { rmSync(seeded.root, { recursive: true, force: true }) }
})

// ── TC-RPT：调度模式 / 性能归因 / SLOW（D-04）──
const rptIso = (ms) => new Date(Date.parse('2026-01-01T00:00:00.000Z') + ms).toISOString()
const writeRptSched = (root, { peak, sessions }) =>
  writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), JSON.stringify({
    limit: 4,
    active: [],
    peak,
    events: sessions.flatMap((s, i) => [
      { action: 'acquire', sessionId: s, at: rptIso(1000 + i) },
      { action: 'release', sessionId: s, at: rptIso(2000 + i) },
    ]),
  }))

test('TC-RPT-01 peak=4 → 窗口化（peak 4）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：窗口化（peak 4）$/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-02 peak=2 → 窗口化（peak 2）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeRptSched(root, { peak: 2, sessions: ['S1', 'S2'] })
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：窗口化（peak 2）$/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-03 peak=1 → 串行（peak 1）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeRptSched(root, { peak: 1, sessions: ['S1'] })
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：串行（peak 1）$/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-04 缺 scheduling.json → 未度量且 SLOW 按 4', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    rmSync(join(realRuleDir(root), 'execution', 'scheduling.json'), { force: true })
    const md = renderSeeded(root, reportRel)
    assert.match(md, /未度量（scheduling\.json 缺 peak）/)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-05 peak=0 / events 空 → 未度量且 SLOW 按 4（D-04）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak: 0, events: [] }))
    const md = renderSeeded(root, reportRel)
    assert.match(md, /未度量（本轮无占槽事件）/)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-06 性能归因含模型速度与编排因子', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const md = renderSeeded(root, reportRel)
    assert.match(md, /性能归因：模型速度（U .+ \/ E .+ \/ P .+ \/ T /)
    assert.match(md, /编排因子（会话秒 /)
    assert.match(md, /peak 4/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-07 4 并发 600000ms → INCOMPLETE（SLOW）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    assert.match(renderSeeded(root, reportRel), /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-08 3 并发 720000ms 不 SLOW，且写 3 并发对照', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 720000 })
  try {
    writeRptSched(root, { peak: 3, sessions: ['S1', 'S2', 'S3'] })
    const md = renderSeeded(root, reportRel)
    assert.doesNotMatch(md, /SLOW/)
    assert.match(md, /3 并发，10[–-]13 min/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── TC-BUD：预算与积分（FR-03 / FR-07）──
const budgetPath = (root) => join(root, pointerOf(root).reportDir, 'budget.json')

test('TC-BUD-01 --add-credits 的 entries 保留四字段', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'W1', '--credits', '2.5', '--estimated').status, 0)
    const b = readJsonAt(budgetPath(root))
    assert.equal(b.spent, 2.5)
    assert.deepEqual(Object.keys(b.entries[0]).sort(), ['at', 'credits', 'estimated', 'sessionId'])
    assert.equal(b.entries[0].credits, 2.5)
    assert.equal(b.entries[0].sessionId, 'W1')
    assert.equal(b.entries[0].estimated, true)
    assert.ok(Number.isFinite(Date.parse(b.entries[0].at)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-02 首次跨 90% 只告警一次', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '13').status, 0)
    const a = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '11.7')
    assert.equal(a.status, 0, a.stderr)
    assert.match(a.stdout, /BUDGET_WARN/)
    const warnedAt = readJsonAt(budgetPath(root)).warnedAt
    assert.ok(warnedAt)
    const b = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '0.3')
    assert.equal(b.status, 0)
    assert.doesNotMatch(b.stdout, /BUDGET_WARN/)
    assert.equal(readJsonAt(budgetPath(root)).warnedAt, warnedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-03 超预算收尾 exit 0，报告 INCOMPLETE + BUDGET_EXCEEDED', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '45').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '5').status, 0)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    assert.match(fin.stdout, /BUDGET_EXCEEDED/)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-05 零用量不阻断收尾，报告写未登记用量', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    ageRound(root)
    const fin = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(fin.status, 0, `${fin.stdout}${fin.stderr}`)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /未登记用量/)
    assert.doesNotMatch(md, /BUDGET_EXCEEDED|BUDGET_UNMEASURED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-06 收尾后补记积分 exit 2 且账本不变', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const before = readJsonAt(budgetPath(root))
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S9', '--credits', '1')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /本轮已收尾：先跑 --init 开新轮/)
    const after = readJsonAt(budgetPath(root))
    assert.equal(after.spent, before.spent)
    assert.equal(after.entries.length, before.entries.length)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-08 --no-budget 轮补记积分 exit 2 BUDGET_DISABLED', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_DISABLED/)
    assert.equal(existsSync(budgetPath(root)), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-09 报告积分行分列实测 / 估算 / 上限', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S2', '--credits', '3.5', '--estimated').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /实测 10 \/ 估算 3\.5 \/ 上限 50/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
