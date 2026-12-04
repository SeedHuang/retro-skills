// rule-report-part22.test.mjs —— 从 rule-report.test.mjs 拆分出的第 22/24 片（用例体逐字未改）。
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

test('--finish 报告生成失败 → exit 2 且本轮不收尾，修复后可重试（原子性）', () => {
  const root = fullFixture()
  const templateFile = join(root, 'skills', 'rule-eval', 'assets', 'report-template.md')
  let saved = null
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    saved = readFileSync(templateFile, 'utf8')
    rmSync(templateFile, { force: true })
    ageRound(root)
    const bad = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(bad.status, 2, `${bad.stdout}${bad.stderr}`)
    assert.match(bad.stderr, /报告生成失败/)
    assert.equal(pointerOf(root).finishedAt, null, '失败不得标记收尾')
    assert.equal(pointerOf(root).abandoned, false)
    const run = readJsonAt(join(root, pointerOf(root).reportDir, 'run.json'))
    assert.equal(run.finishedAt, undefined, 'run.json 也要回滚')

    writeFileSync(templateFile, saved)
    const ok = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.ok(pointerOf(root).finishedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-RPT-04 缺 scheduling.json → 未度量且 SLOW 按 4', () => {
  const { root, reportRel } = seedTimedRound({ peak: 4, roundMs: 600000 })
  try {
    rmSync(join(realRuleDir(root), 'execution', 'scheduling.json'), { force: true })
    const md = renderSeeded(root, reportRel)
    assert.match(md, /未度量（scheduling\.json 缺 peak）/)
    assert.match(md, /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
