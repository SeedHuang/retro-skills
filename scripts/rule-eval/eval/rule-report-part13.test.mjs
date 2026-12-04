// rule-report-part13.test.mjs —— 从 rule-report.test.mjs 拆分出的第 13/24 片（用例体逐字未改）。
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

test('TC-BUD-06 收尾后补记积分 exit 2 且账本不变', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--budget', '50').status, 0)
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const before = readJsonAt(budgetPath(root))
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S9', '--credits', '1')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /本轮已收尾：先跑 --init 开新轮/)
    const after = readJsonAt(budgetPath(root))
    assert.equal(after.spent, before.spent)
    assert.equal(after.entries.length, before.entries.length)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('缺执行度时长 → 顶部不为 PASS，§5 执行度格「未完成」（AC12）', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init').status, 0)
    // 只打理解度 / 复述 / 稳定性三段，独缺执行度
    const base = realRuleDir(root)
    const at = new Date(Date.now() - 30000).toISOString()
    for (const [rel, key, kind] of [
      ['understanding/timing/batch-1.json', 'batch-1', 'understanding'],
      ['execution/timing/T01-20260999-01-R1.json', 'x-R1', 'replay'],
      ['execution/timing/stability-T01-v1.json', 'stability-T01-v1', 'stability'],
    ]) {
      mkdirSync(dirname(join(base, rel)), { recursive: true })
      writeFileSync(join(base, rel), JSON.stringify({ key, startedAt: at, meta: { kind } }))
    }
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    const md = readFileSync(join(root, ptr.reportDir, `rule-four-dim-report-${REAL_MODEL}.md`), 'utf8')
    const head = md.split('\n').slice(0, 20).join('\n')
    assert.doesNotMatch(head, /状态：PASS/)
    assert.match(md, /\| 执行度 \| 未完成 \|/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-BUD-08 --no-budget 轮补记积分 exit 2 BUDGET_DISABLED', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget').status, 0)
    const r = runReport(root, '--model', REAL_MODEL, '--add-credits', '--session-id', 'S1', '--credits', '10')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_DISABLED/)
    assert.equal(existsSync(budgetPath(root)), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
