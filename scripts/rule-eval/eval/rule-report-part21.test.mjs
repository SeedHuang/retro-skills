// rule-report-part21.test.mjs —— 从 rule-report.test.mjs 拆分出的第 21/24 片（用例体逐字未改）。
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

test('TC-RPT-07 4 并发 600000ms → INCOMPLETE（SLOW）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    assert.match(renderSeeded(root, reportRel), /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
