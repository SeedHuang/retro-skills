// rule-report-part06.test.mjs —— 从 rule-report.test.mjs 拆分出的第 6/24 片（用例体逐字未改）。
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
