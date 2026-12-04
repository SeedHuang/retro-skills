// rule-report-part05.test.mjs —— 从 rule-report.test.mjs 拆分出的第 5/24 片（用例体逐字未改）。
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

test('总状态：用例评分 FAIL 时报告不能 PASS', () => {
  const root = fixture()
  try {
    const failed = { ...RESULT, ok: false, failures: ['W10 结论缺关键词'] }
    assert.match(overallStatus(root, 'demo', failed).status, /用例评分 FAIL/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('extractJsonObject：跳过前置带大括号日志，取真实 JSON', () => {
  const got = extractJsonObject('warn {not json}\n{"ok":true,"n":{"a":1}}\nFAIL {"x":1}')
  assert.deepEqual(got, { ok: true, n: { a: 1 } })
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
