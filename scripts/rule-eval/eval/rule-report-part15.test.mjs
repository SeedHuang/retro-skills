// rule-report-part15.test.mjs —— 从 rule-report.test.mjs 拆分出的第 15/24 片（用例体逐字未改）。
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
