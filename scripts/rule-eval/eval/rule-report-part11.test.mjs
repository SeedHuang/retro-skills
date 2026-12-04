// rule-report-part11.test.mjs —— 从 rule-report.test.mjs 拆分出的第 11/24 片（用例体逐字未改）。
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

test('--reopen：正文变 → exit 2，提示 clean/apply/重签', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'output', 'rules', `${REAL_RULE}.md`), '\n<!-- drift -->\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.match(r.stderr, /重签/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--reopen：正文或生成器变 → exit 2 且不建目录', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const before = pointerOf(root)
    appendFileSync(join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), '\n// drift\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.deepEqual(pointerOf(root), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-BUD-01 --add-credits 的 entries 保留四字段', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'W1', '--credits', '2.5', '--estimated').status, 0)
    const b = readJsonAt(budgetPath(root))
    assert.equal(b.spent, 2.5)
    assert.deepEqual(Object.keys(b.entries[0]).sort(), ['at', 'credits', 'estimated', 'sessionId'])
    assert.equal(b.entries[0].credits, 2.5)
    assert.equal(b.entries[0].sessionId, 'W1')
    assert.equal(b.entries[0].estimated, true)
    assert.ok(Number.isFinite(Date.parse(b.entries[0].at)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
