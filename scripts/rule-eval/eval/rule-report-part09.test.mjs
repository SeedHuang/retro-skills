// rule-report-part09.test.mjs —— 从 rule-report.test.mjs 拆分出的第 9/24 片（用例体逐字未改）。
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

test('缺 answers 时判未评测（NOT_READY）', () => {
  const root = fixture({ ready: false })
  try {
    assert.throws(() => assertReady(locateConfig(root, 'demo')), (e) => e.code === 'NOT_READY')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
