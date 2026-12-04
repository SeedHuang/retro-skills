// rule-report-part08.test.mjs —— 从 rule-report.test.mjs 拆分出的第 8/24 片（用例体逐字未改）。
// 拆分理由：同一文件内的用例串行执行，单文件 200s 卡住整个测试段；分片后由测试运行器并行调度。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, copyFileSync, existsSync, appendFileSync, mkdtempSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { locateConfig, assertReady, loadInputs, buildTables, renderReport, buildExecutionSection, buildUnderstandingSection, locateReviewData, extractJsonObject, semanticGate, performanceStats, batchSuspect, renderFactBlock, stabilityCount, perfScopeText, p99Note, factGate, overallStatus, answerTokenStats, replaySlimStats, roundMetaOf, roundDurationOf, independenceSummary, statusWithGates, segmentSpans, collectIndependence, roundGates, renderPerfRows, roundPeakOf } from './rule-report.mjs'
import { migrateRule } from './rule-run.mjs'
import { singleModelManifestView, manifestModels, evaluatedModels, completeModels, reportPathFor } from './rule-report.mjs'
import { TEMPLATE, fixture, DIMS, RESULT, multiModelFixture, ROUND_META_REL, EXEC_MANIFEST_REL, putExecManifest, renderModelReport, putRoundMeta, CLI, REPO, REAL_RULE, REAL_MODEL, realRuleDir, fullFixture, seedUnproven, runReport, readJsonAt, pointerOf, ageRound, stampOf, snapshotFiles, seedFourSegments, reportFile, seedRoundSegments, EXEC_CLI, pointerFile, pickLines, seedTimedRound, renderSeeded, rptIso, writeRptSched, budgetPath } from './rule-report-support.mjs'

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

test('TC-RPT-02 peak=2 → 窗口化（peak 2）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeRptSched(root, { peak: 2, sessions: ['S1', 'S2'] })
    assert.match(renderSeeded(root, reportRel), /^> 调度模式：窗口化（peak 2）$/m)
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

test('独立性行：无应检对象写「无可检对象」', () => {
  const root = fixture()
  try {
    const md = renderModelReport(root, 'DeepSeek')
    assert.match(md, /无可检对象/)
    assert.match(md, /已登记，不等于已审计/)
  } finally { rmSync(root, { recursive: true, force: true }) }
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
