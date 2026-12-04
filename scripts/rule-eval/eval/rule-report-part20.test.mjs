// rule-report-part20.test.mjs —— 从 rule-report.test.mjs 拆分出的第 20/24 片（用例体逐字未改）。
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

test('收尾后普通 CLI 重生成：超预算不丢 INCOMPLETE（与积分行同源）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--budget', '50').status, 0)
    const dir = pointerOf(root).reportDir
    writeFileSync(join(root, dir, 'budget.json'), JSON.stringify({ limit: 50, spent: 60, warnedAt: null, entries: [{ sessionId: 'S1', credits: 60 }] }))
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const again = runReport(root, '--model', REAL_MODEL)
    assert.match(again.stdout, /status=INCOMPLETE/, `${again.stdout}${again.stderr}`)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /状态：INCOMPLETE/)
    assert.match(md, /BUDGET_EXCEEDED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-RPT-05 peak=0 / events 空 → 未度量且 SLOW 按 4（D-04）', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak: 0, events: [] }))
    const md = renderSeeded(root, reportRel)
    assert.match(md, /未度量（本轮无占槽事件）/)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
