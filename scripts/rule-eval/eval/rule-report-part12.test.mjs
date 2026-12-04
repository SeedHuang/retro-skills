// rule-report-part12.test.mjs —— 从 rule-report.test.mjs 拆分出的第 12/24 片（用例体逐字未改）。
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
