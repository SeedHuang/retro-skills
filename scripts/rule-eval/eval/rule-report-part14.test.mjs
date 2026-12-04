// rule-report-part14.test.mjs —— 从 rule-report.test.mjs 拆分出的第 14/24 片（用例体逐字未改）。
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

test('独立性行：已证明/未证明文本 + 「已登记，不等于已审计」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    seedUnproven(root)
    seedFourSegments(root)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /已证明 \d+\/\d+（未证明：/)
    assert.match(md, /under:/)
    assert.match(md, /已登记，不等于已审计/)
    assert.match(md, /peak（累计）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('新路径未闭合区间：该段置 null，报告写「未完成」且 INCOMPLETE', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const round = basename(pointerOf(root).reportDir)
    const dir = join(realRuleDir(root), 'execution', 'timing', REAL_MODEL, round, 'exec')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'S1.json'), JSON.stringify({ modelId: REAL_MODEL, roundId: round, kind: 'exec', sessionId: 'S1', intervals: [{ startedAt: new Date(Date.now() - 5000).toISOString() }] }))
    const seg = segmentSpans({ root, rule: REAL_RULE, modelId: REAL_MODEL, roundId: round, now: new Date(), legacy: true })
    assert.equal(seg.incomplete, true)
    assert.equal(seg.spans.execution, null)
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const md = readFileSync(reportFile(root, REAL_MODEL), 'utf8')
    assert.match(md, /\| 执行度 \| 未完成 \|/)
    assert.match(md, /状态：INCOMPLETE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未完成轮再 --init → exit 2，提示 --finish 与 --abandon（AC13）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    const before = readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule'))
    const r = runReport(root, '--model', REAL_MODEL, '--init')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /--finish/)
    assert.match(r.stderr, /--abandon/)
    assert.deepEqual(readdirSync(join(root, 'docs', 'reports', 'evaluation', 'rule')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
