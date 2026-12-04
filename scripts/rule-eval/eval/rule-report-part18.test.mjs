// rule-report-part18.test.mjs —— 从 rule-report.test.mjs 拆分出的第 18/24 片（用例体逐字未改）。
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

test('TC-RPT-06 性能归因含模型速度与编排因子', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    const md = renderSeeded(root, reportRel)
    assert.match(md, /性能归因：模型速度（U .+ \/ E .+ \/ P .+ \/ T /)
    assert.match(md, /编排因子（会话秒 /)
    assert.match(md, /peak 4/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
