// rule-report-part23.test.mjs —— 从 rule-report.test.mjs 拆分出的第 23/24 片（用例体逐字未改）。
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
