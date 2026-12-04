// rule-report-part17.test.mjs —— 从 rule-report.test.mjs 拆分出的第 17/24 片（用例体逐字未改）。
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

test('TC-RPT-08 3 并发 720000ms 不 SLOW，且写 3 并发对照', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 720000 })
  try {
    writeRptSched(root, { peak: 3, sessions: ['S1', 'S2', 'S3'] })
    const md = renderSeeded(root, reportRel)
    assert.doesNotMatch(md, /SLOW/)
    assert.match(md, /3 并发，10[–-]13 min/)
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
